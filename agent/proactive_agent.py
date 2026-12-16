"""Proactive Student Deals & Budget Recipe Cloud Agent.

Uses google-adk with gemini-4-hydrogen, google_search, and url_context tools
to discover weekly supermarket offers for the configured city/postal code,
generate 3 overlapping-ingredient budget student recipes, persist data/latest.json,
and notify the mobile app via the Expo Push API.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sys
from typing import Literal, Optional

from pydantic import BaseModel, Field
import requests

# Map GEMINI_API_KEY -> GOOGLE_API_KEY so google-adk/google-genai works with either env var.
if not os.environ.get("GOOGLE_API_KEY") and os.environ.get("GEMINI_API_KEY"):
    os.environ["GOOGLE_API_KEY"] = os.environ["GEMINI_API_KEY"]

from google.adk.agents import LlmAgent  # noqa: E402
from google.adk.runners import InMemoryRunner  # noqa: E402
from google.adk.tools import google_search  # noqa: E402

try:  # noqa: E402
    from google.adk.tools import url_context
except ImportError:  # pragma: no cover - compatibility fallback
    from google.adk.tools.url_context_tool import url_context  # type: ignore

from google.genai import types  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
FLYERS_DIR = DATA_DIR / "flyers"
CONFIG_PATH = DATA_DIR / "config.json"
PREFS_PATH = DATA_DIR / "user_preferences.json"
OUTPUT_PATH = DATA_DIR / "latest.json"
EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
MODEL_NAME = "gemini-4-hydrogen"


class DealSpecs(BaseModel):
    brand: str = ""
    pricePerUnit: str = ""
    storage: str = ""
    notes: str = ""


class DealMacros(BaseModel):
    caloriesPer100g: float = Field(ge=0)
    proteinG: float = Field(ge=0)
    carbsG: float = Field(ge=0)
    fatG: float = Field(ge=0)
    fiberG: float = Field(ge=0)


class Deal(BaseModel):
    id: str
    supermarket: str
    item: str
    originalPrice: float = Field(ge=0)
    salePrice: float = Field(ge=0)
    discountPercent: int = Field(ge=0, le=99)
    unit: str
    validUntil: str
    category: str
    sourceUrl: Optional[str] = None
    specs: Optional[DealSpecs] = None
    macros: Optional[DealMacros] = None


class RecipeIngredient(BaseModel):
    name: str
    amount: str
    onSale: bool
    supermarket: Optional[str] = None
    discountPercent: Optional[int] = Field(default=None, ge=0, le=99)


class Recipe(BaseModel):
    id: str
    title: str
    prepTimeMinutes: int = Field(gt=0)
    servings: int = Field(gt=0)
    estimatedCostPerServing: float = Field(ge=0)
    totalEstimatedCost: float = Field(ge=0)
    difficulty: Literal["Easy", "Medium"]
    overlappingDealItems: list[str]
    ingredients: list[RecipeIngredient]
    steps: list[str]
    studentTip: str
    tags: list[str] = Field(default_factory=list)
    isWildcard: bool = False
    wildcardStyle: Optional[str] = None
    wildcardHighlight: Optional[str] = None


class LocationInfo(BaseModel):
    city: str
    postalCode: str


class DealsPayload(BaseModel):
    generatedAt: str
    location: LocationInfo
    currency: str
    summary: str
    deals: list[Deal] = Field(min_length=1)
    recipes: list[Recipe] = Field(min_length=3, max_length=10)


def load_config() -> dict:
    if not CONFIG_PATH.exists():
        raise FileNotFoundError(f"Missing config file at {CONFIG_PATH}")
    with CONFIG_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def load_user_preferences() -> dict:
    if not PREFS_PATH.exists():
        return {
            "foodLikes": [],
            "goals": [],
            "topWeightedTags": [],
            "avoidedTags": [],
            "explorationCandidates": ["Japanese", "Korean BBQ", "Moroccan", "Thai"],
        }
    with PREFS_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def should_run_today(frequency: str) -> bool:
    """Honor user frequency on cron runs; always run on manual or local invocations."""
    force_run = os.environ.get("FORCE_RUN", "").strip().lower() == "true"
    event_name = os.environ.get("GITHUB_EVENT_NAME", "").strip().lower()
    if force_run or event_name != "schedule":
        return True

    weekday = datetime.now(timezone.utc).weekday()  # 0=Mon ... 6=Sun
    freq = (frequency or "weekly").strip().lower()
    if freq == "daily":
        return True
    if freq == "twice_weekly":
        return weekday in (0, 3)  # Monday & Thursday
    return weekday == 0  # Weekly on Monday


def load_flyer_context_for_stores(supermarkets: list[str]) -> str:
    """Summarize pre-scraped live weekly flyers and deals for the user's stores."""
    if not FLYERS_DIR.exists() or not supermarkets:
        return ""
    wanted = [s.strip().lower() for s in supermarkets if s.strip()]
    flyer_lines: list[str] = []
    deal_lines: list[str] = []

    for json_file in sorted(FLYERS_DIR.glob("*.json")):
        if json_file.name == "manifest.json":
            continue
        try:
            data = json.loads(json_file.read_text(encoding="utf-8"))
        except Exception:
            continue
        for f in data.get("flyers", []):
            store = str(f.get("supermarket", "")).lower()
            if any(w in store or store in w for w in wanted):
                flyer_lines.append(
                    f"- {f.get('supermarket')}: {f.get('title')} ({f.get('dateLabel')}) -> {f.get('flyerUrl')}"
                )
        for d in data.get("deals", []):
            if not d.get("isLiveScraped"):
                continue
            store = str(d.get("supermarket", "")).lower()
            if any(w in store or store in w for w in wanted):
                deal_lines.append(
                    f"- [{d.get('supermarket')}] {d.get('item')}: {d.get('currency', '')} {d.get('salePrice')} "
                    f"(was {d.get('originalPrice')}, -{d.get('discountPercent')}%) valid {d.get('validUntil')}"
                )

    sections: list[str] = []
    if flyer_lines:
        sections.append("Verified active weekly flyers:\n" + "\n".join(flyer_lines[:15]))
    if deal_lines:
        sections.append("Pre-scraped live discounts:\n" + "\n".join(deal_lines[:24]))
    return "\n\n".join(sections)


def extract_json_object(raw_text: str) -> dict:
    """Extract the top-level JSON object from model output (handles markdown fences)."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    else:
        first_brace = cleaned.find("{")
        last_brace = cleaned.rfind("}")
        if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
            cleaned = cleaned[first_brace : last_brace + 1]
    return json.loads(cleaned)


def build_agent() -> LlmAgent:
    instruction = """
You are a proactive student grocery savings & meal-planning agent.
You have access to two built-in tools:
1. google_search: Search for current weekly supermarket brochures, flyers, and discounts.
2. url_context: Read and verify offer pages/brochures discovered from search.

Your task:
1. Use google_search to look up THIS WEEK'S active supermarket discounts and weekly offers
   for the requested city, postal code, country, and list of supermarkets.
2. Use url_context on the most relevant supermarket flyer/offer URLs you find to verify
   exact items, sale prices, original prices, units, and valid dates.
3. Select 6 to 12 student-friendly edible discounted food & drink items (proteins, carbs, produce,
   dairy, snacks, drinks, and optionally alcohol) across the chosen supermarkets.
   STRICT EDIBLE-ONLY RULE: Include ONLY items you can eat or drink (food, drinks, snacks, alcohol).
   NEVER include beauty, cosmetics, skincare, haircare, aesthetic products, hygiene/cleaning supplies,
   paper goods, appliances, electronics, furniture, or non-edible household items.
   LANGUAGE RULE: Write EVERY deal item name, unit, spec, note, and recipe strictly in English
   (translate local supermarket product names such as Schweinsbraten -> Pork Neck Roast).
4. Implement an **80/20 Explore-vs-Exploit** meal batch of **EXACTLY 5 real, culinary-authentic recipes**
   (under 35 min prep) that feel like genuine meals rather than forcing all discounted items into every dish:
   - Use **1 or more discounted items as anchor components** (`"onSale": true`) paired with **authentic
     everyday non-sale ingredients** (`"onSale": false, "supermarket": null` such as eggs, garlic, ginger,
     herbs, tortillas, yogurt, soy sauce, lemon, crusty bread, etc.) needed to make each dish genuinely delicious.
   - **Same-Supermarket Pairing Rule:** Whenever a recipe pairs **2 or more discounted ingredients**,
     STRONGLY prioritize pairing discounted items from the **SAME supermarket chain** so the student makes
     fewer trips (only mix chains when no compatible pair exists in one store).
   - **4 Exploitation recipes (80%):** Strongly aligned to the user's `topWeightedTags`, `foodLikes`,
     and `goals`, while STRICTLY avoiding any tags or ingredients in `avoidedTags`. Each recipe should be a
     distinct cuisine/format (never repeating the same 4 deal items across dishes).
   - **1 Exploration Wildcard recipe (20%):** Pick a novel food style from `explorationCandidates` that the
     user has never tried, set `"isWildcard": true`, `"wildcardStyle": "<chosen style>"`, and
     `"wildcardHighlight": "<explain which discounted supermarket items make it cheap to try this week>"`.
5. Include structured `"tags"` (lowercase cuisine, cooking style, and key discounted ingredient tags) on EVERY recipe.
6. Output ONLY a single valid JSON object (no surrounding commentary) matching this schema:
{
  "generatedAt": "<ISO-8601 UTC timestamp>",
  "location": { "city": "<city>", "postalCode": "<postalCode>" },
  "currency": "<currency code>",
  "summary": "<1 concise sentence summarizing this week's savings>",
  "deals": [
    {
      "id": "deal-1",
      "supermarket": "<name>",
      "item": "<product name>",
      "originalPrice": 3.99,
      "salePrice": 2.49,
      "discountPercent": 38,
      "unit": "<pack weight or volume>",
      "validUntil": "YYYY-MM-DD",
      "category": "<Produce|Meat & Poultry|Dairy|Pantry|Bakery|Frozen>",
      "sourceUrl": "<verified URL or null>",
      "specs": {
        "brand": "<brand or store label>",
        "pricePerUnit": "<e.g. €2.99 / kg>",
        "storage": "<Chilled | Dry Pantry | Frozen>",
        "notes": "<1 short practical note>"
      },
      "macros": {
        "caloriesPer100g": 179,
        "proteinG": 18.6,
        "carbsG": 0.0,
        "fatG": 11.4,
        "fiberG": 0.0
      }
    }
  ],
  "recipes": [
    {
      "id": "recipe-1",
      "title": "<recipe title>",
      "prepTimeMinutes": 25,
      "servings": 4,
      "estimatedCostPerServing": 1.35,
      "totalEstimatedCost": 5.40,
      "difficulty": "Easy",
      "overlappingDealItems": ["<exact deal item name>", "..."],
      "ingredients": [
        { "name": "<ingredient>", "amount": "<qty>", "onSale": true, "supermarket": "<name or null>", "discountPercent": 40 },
        { "name": "<fresh non-sale aliment>", "amount": "<qty>", "onSale": false, "supermarket": null, "discountPercent": null }
      ],
      "steps": ["<step 1>", "<step 2>", "..."],
      "studentTip": "<practical leftover/budget tip>",
      "tags": ["<cuisine tag>", "<style tag>", "<main deal ingredient>"],
      "isWildcard": false,
      "wildcardStyle": null,
      "wildcardHighlight": null
    }
  ]
}
Ensure all prices are realistic numbers in the user's currency, discountPercent is an integer,
and recipes contain 5 entries (4 tailored to topWeightedTags + 1 Wildcard exploration recipe).
""".strip()

    return LlmAgent(
        name="student_deals_agent",
        model=MODEL_NAME,
        description=(
            "Searches local weekly supermarket flyers and creates an 80/20 Explore-vs-Exploit "
            "batch of overlapping-ingredient student budget recipes."
        ),
        instruction=instruction,
        tools=[google_search, url_context],
    )


async def run_agent(config: dict, prefs: dict) -> DealsPayload:
    agent = build_agent()
    app_name = "student_deals_app"
    user_id = "github-actions"
    session_id = f"run-{int(datetime.now(timezone.utc).timestamp())}"

    runner = InMemoryRunner(agent=agent, app_name=app_name)
    await runner.session_service.create_session(
        app_name=app_name,
        user_id=user_id,
        session_id=session_id,
    )

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    supermarkets_str = ", ".join(config.get("supermarkets", [])) or "Lidl, Aldi"
    radius_km = config.get("radiusKm", 5)

    top_tags = ", ".join(
        f"{t.get('tag')} ({t.get('weight')})" for t in prefs.get("topWeightedTags", [])[:8]
    ) or ", ".join(prefs.get("foodLikes", [])) or "High-Protein, Budget Student"
    avoid_tags = ", ".join(
        f"{t.get('tag')} ({t.get('weight')})" for t in prefs.get("avoidedTags", [])[:6]
    ) or "None"
    explore_candidates = ", ".join(prefs.get("explorationCandidates", [])[:6]) or "Japanese, Korean BBQ, Moroccan"
    goals_str = ", ".join(prefs.get("goals", [])) or "Cut grocery bill & minimize waste"
    flyer_context = load_flyer_context_for_stores(config.get("supermarkets", []))
    flyer_block = f"\n{flyer_context}\n" if flyer_context else ""

    prompt = (
        f"Today's date (UTC) is {today_str}.\n"
        f"User location: {config.get('city', 'Madrid')}, postal code {config.get('postalCode', '28015')}, "
        f"country {config.get('country', 'Spain')} (search radius: {radius_km} km).\n"
        f"Preferred currency: {config.get('currency', 'EUR')}.\n"
        f"Selected nearby supermarkets: {supermarkets_str}.\n"
        f"User goals: {goals_str}.\n"
        f"Top-weighted liked tags: {top_tags}.\n"
        f"Avoided / disliked tags: {avoid_tags}.\n"
        f"Exploration Wildcard candidates (novel cuisines to introduce): {explore_candidates}.\n"
        f"{flyer_block}\n"
        "Find current weekly supermarket deals in this area using google_search and inspect "
        "relevant offer URLs with url_context. Populate specs and macros per 100g for every deal, "
        "then generate an 80/20 Explore-vs-Exploit batch of 5 genuinely varied, real recipes "
        "(4 matching top-weighted tags and 1 Wildcard exploration card from explorationCandidates), "
        "each combining 1-2 discounted anchor items (strongly prioritizing items from the SAME "
        "supermarket chain when pairing 2+ deals) with real everyday non-sale ingredients and structured tags."
    )

    message = types.Content(role="user", parts=[types.Part(text=prompt)])
    final_chunks: list[str] = []

    async for event in runner.run_async(
        user_id=user_id,
        session_id=session_id,
        new_message=message,
    ):
        if event.is_final_response() and event.content and event.content.parts:
            for part in event.content.parts:
                if getattr(part, "text", None):
                    final_chunks.append(part.text)

    raw_response = "\n".join(final_chunks).strip()
    if not raw_response:
        raise RuntimeError("Agent returned an empty response.")

    parsed = extract_json_object(raw_response)
    parsed["generatedAt"] = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    parsed["location"] = {
        "city": str(config.get("city", parsed.get("location", {}).get("city", ""))),
        "postalCode": str(config.get("postalCode", parsed.get("location", {}).get("postalCode", ""))),
    }
    parsed["currency"] = str(config.get("currency", parsed.get("currency", "EUR")))

    return DealsPayload.model_validate(parsed)


def send_expo_push_notification(token: str, payload: DealsPayload) -> None:
    if not token or not token.startswith("ExponentPushToken["):
        print("No valid Expo Push Token configured; skipping push notification.")
        return

    top_discount = max((d.discountPercent for d in payload.deals), default=0)
    body = (
        f"We snatched {len(payload.deals)} deals up to -{top_discount}% in {payload.location.city} "
        f"+ {len(payload.recipes)} recipes!"
    )
    message = {
        "to": token,
        "sound": "default",
        "title": "Snatch — New Deals & Recipes",
        "body": body,
        "data": {
            "generatedAt": payload.generatedAt,
            "dealCount": len(payload.deals),
            "recipeCount": len(payload.recipes),
        },
    }

    resp = requests.post(
        EXPO_PUSH_URL,
        json=message,
        headers={
            "Accept": "application/json",
            "Accept-Encoding": "gzip, deflate",
            "Content-Type": "application/json",
        },
        timeout=15,
    )
    resp.raise_for_status()
    print(f"Expo push response ({resp.status_code}): {resp.text}")


def main() -> int:
    config = load_config()
    prefs = load_user_preferences()
    frequency = str(config.get("frequency", "weekly"))

    if not should_run_today(frequency):
        print(f"Skipping scheduled run today for frequency='{frequency}'.")
        return 0

    if not os.environ.get("GOOGLE_API_KEY"):
        print("ERROR: GEMINI_API_KEY / GOOGLE_API_KEY environment variable is not set.", file=sys.stderr)
        return 1

    print(
        f"Running proactive agent ({MODEL_NAME}) for {config.get('city')} "
        f"({config.get('postalCode')}) across {config.get('supermarkets')}..."
    )
    payload = asyncio.run(run_agent(config, prefs))

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as fh:
        json.dump(payload.model_dump(), fh, indent=2, ensure_ascii=False)
        fh.write("\n")

    print(f"Wrote {len(payload.deals)} deals and {len(payload.recipes)} recipes to {OUTPUT_PATH}.")

    push_token = os.environ.get("EXPO_PUSH_TOKEN") or str(config.get("expoPushToken", "")).strip()
    try:
        send_expo_push_notification(push_token, payload)
    except Exception as exc:  # pragma: no cover - don't fail data commit on push error
        print(f"WARNING: Failed to send Expo push notification: {exc}", file=sys.stderr)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
