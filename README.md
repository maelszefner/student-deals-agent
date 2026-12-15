# Student Deals & Proactive Recipe Agent

An end-to-end automated student grocery deals and meal-planning system powered by **Expo (React Native + TypeScript)**, **Google ADK (`gemini-4-hydrogen`)**, and **GitHub Actions**.

## Architecture

- `/mobile` — Expo Router TypeScript mobile app with OTA updates (`expo-updates`), EAS Android APK preview profile (`eas.json`), and 3 screens:
  1. **Deals** (`app/(tabs)/index.tsx`) — Live feed of local supermarket discounts with search and supermarket filters.
  2. **Recipes** (`app/(tabs)/recipes.tsx`) — 3 AI-generated budget student recipes built around overlapping discounted ingredients.
  3. **Setup** (`app/(tabs)/setup.tsx`) — Configure city/postal code, supermarkets, schedule frequency, Expo Push notifications, and sync settings directly to `data/config.json` via the GitHub Contents API.
- `/agent` — Python script (`proactive_agent.py`) using `google-adk`, `gemini-4-hydrogen`, `google_search`, and `url_context` to read `data/config.json`, verify weekly offers, produce `data/latest.json`, and send push alerts via the Expo Push API.
- `/data` — Shared repository state (`config.json` and `latest.json`) read by both the cloud agent and the mobile app.
- `/.github/workflows/proactive.yml` — Scheduled (`cron`) and manual (`workflow_dispatch`) GitHub Actions workflow that runs the agent and commits updated JSON back to `main`.

## Setup

1. Store your Gemini API key as a GitHub Actions secret:
   ```bash
   gh secret set GEMINI_API_KEY
   ```
2. Trigger the workflow manually from the GitHub **Actions** tab (or from the **Setup** tab inside the app after adding a fine-grained GitHub Personal Access Token with **Contents: Read & Write** and **Actions: Read & Write** scoped to `student-deals-agent`).
3. Build or publish OTA updates from `/mobile`:
   ```bash
   cd mobile
   eas build -p android --profile preview --non-interactive
   eas update --branch preview --message "Update UI"
   ```
