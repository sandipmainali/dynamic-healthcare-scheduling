-- Ensure patient signup works even when application seed data was not run first.
-- This migration is safe to re-run and must be applied to the same database
-- that backs Supabase Auth.

INSERT INTO public.roles (id, code, description)
VALUES ('00000000-0000-4000-8000-000000000001'::uuid, 'PATIENT', 'Patient')
ON CONFLICT (code) DO NOTHING;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  app_user_id uuid;
  patient_role_id uuid;
  account_type text;
BEGIN
  account_type := COALESCE(new.raw_user_meta_data ->> 'account_type', 'PATIENT');

  INSERT INTO public.users (id, auth_subject, email, display_name, status, updated_at)
  VALUES (
    new.id,
    new.id,
    COALESCE(new.email, new.id::text || '@unknown.local'),
    NULLIF(COALESCE(new.raw_user_meta_data ->> 'full_name', ''), ''),
    CASE WHEN account_type = 'PATIENT' THEN 'ACTIVE'::"UserStatus" ELSE 'INVITED'::"UserStatus" END,
    now()
  )
  ON CONFLICT (auth_subject) DO UPDATE
    SET email = EXCLUDED.email,
        display_name = COALESCE(public.users.display_name, EXCLUDED.display_name),
        updated_at = now()
  RETURNING id INTO app_user_id;

  IF account_type = 'PATIENT' THEN
    SELECT id INTO STRICT patient_role_id FROM public.roles WHERE code = 'PATIENT';

    INSERT INTO public.user_roles (user_id, role_id)
    VALUES (app_user_id, patient_role_id)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.patients (id, user_id, medical_record_no, given_name, family_name, updated_at)
    SELECT
      new.id,
      app_user_id,
      'TMP-' || replace(new.id::text, '-', ''),
      COALESCE(NULLIF(new.raw_user_meta_data ->> 'given_name', ''), 'Pending'),
      COALESCE(NULLIF(new.raw_user_meta_data ->> 'family_name', ''), 'Profile'),
      now()
    WHERE NOT EXISTS (SELECT 1 FROM public.patients p WHERE p.user_id = app_user_id);
  END IF;

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
