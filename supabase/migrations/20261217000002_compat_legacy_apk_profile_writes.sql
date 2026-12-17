-- Keep nullable legacy columns so older Android APK launch #1 bundles
-- never fail with HTTP 400 before downloading the latest OTA update,
-- while a BEFORE trigger forces them to always remain NULL (zero DOB stored).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS birth_year integer DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS birth_month integer DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS birth_day integer DEFAULT NULL;

CREATE OR REPLACE FUNCTION public.strip_legacy_dob_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.birth_year := NULL;
  NEW.birth_month := NULL;
  NEW.birth_day := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_strip_legacy_dob ON public.profiles;
CREATE TRIGGER trg_profiles_strip_legacy_dob
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.strip_legacy_dob_columns();
