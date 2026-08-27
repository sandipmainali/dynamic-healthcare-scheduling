-- Apply with the Supabase CLI after Prisma migrations and role seeding.
-- Never place this file in prisma/migrations: Prisma's shadow DB has no auth schema.

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  app_user_id uuid;
  patient_role_id uuid;
BEGIN
  INSERT INTO public.users (auth_subject, email, display_name, status)
  VALUES (new.id, new.email, COALESCE(new.raw_user_meta_data ->> 'full_name', 'New patient'), 'ACTIVE')
  RETURNING id INTO app_user_id;

  SELECT id INTO patient_role_id FROM public.roles WHERE code = 'PATIENT';
  IF patient_role_id IS NULL THEN
    RAISE EXCEPTION 'PATIENT role must be seeded before user signup';
  END IF;

  INSERT INTO public.user_roles (user_id, role_id) VALUES (app_user_id, patient_role_id);
  INSERT INTO public.patients (user_id, medical_record_no, given_name, family_name)
  VALUES (
    app_user_id,
    'TMP-' || replace(new.id::text, '-', ''),
    COALESCE(new.raw_user_meta_data ->> 'given_name', 'Pending'),
    COALESCE(new.raw_user_meta_data ->> 'family_name', 'Profile')
  );
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_scheduler_or_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    JOIN public.user_roles ur ON ur.user_id = u.id
    JOIN public.roles r ON r.id = ur.role_id
    WHERE u.auth_subject = (SELECT auth.uid()) AND r.code IN ('SCHEDULER', 'ADMIN', 'SUPERADMIN', 'RECEPTIONIST')
  );
$$;

CREATE POLICY "patients read their patient row" ON public.patients FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM public.users WHERE auth_subject = (SELECT auth.uid())) OR public.is_scheduler_or_admin());
CREATE POLICY "patients read own appointments" ON public.appointments FOR SELECT TO authenticated
  USING (patient_id IN (
    SELECT p.id FROM public.patients p JOIN public.users u ON u.id = p.user_id
    WHERE u.auth_subject = (SELECT auth.uid())
  ) OR public.is_scheduler_or_admin());
CREATE POLICY "users read themselves" ON public.users FOR SELECT TO authenticated
  USING (auth_subject = (SELECT auth.uid()) OR public.is_scheduler_or_admin());
CREATE POLICY "users read own notifications" ON public.notifications FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM public.users WHERE auth_subject = (SELECT auth.uid())) OR public.is_scheduler_or_admin());
