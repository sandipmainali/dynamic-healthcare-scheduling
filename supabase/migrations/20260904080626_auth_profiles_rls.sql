-- Apply after Prisma migrations and role seeding. Requires the auth schema (Supabase).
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
  VALUES (
    new.id,
    COALESCE(new.email, new.id::text || '@unknown.local'),
    COALESCE(new.raw_user_meta_data ->> 'full_name', 'New patient'),
    CASE WHEN COALESCE(new.raw_user_meta_data ->> 'account_type', 'PATIENT') = 'PATIENT' THEN 'ACTIVE' ELSE 'INVITED' END
  )
  ON CONFLICT (auth_subject) DO UPDATE
    SET email = EXCLUDED.email,
        display_name = COALESCE(public.users.display_name, EXCLUDED.display_name),
        updated_at = now()
  RETURNING id INTO app_user_id;

  IF COALESCE(new.raw_user_meta_data ->> 'account_type', 'PATIENT') = 'PATIENT' THEN
    SELECT id INTO patient_role_id FROM public.roles WHERE code = 'PATIENT';
    IF patient_role_id IS NULL THEN
      RAISE EXCEPTION 'PATIENT role must be seeded before user signup';
    END IF;

    INSERT INTO public.user_roles (user_id, role_id)
    VALUES (app_user_id, patient_role_id)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.patients (user_id, medical_record_no, given_name, family_name)
    SELECT
      app_user_id,
      'TMP-' || replace(new.id::text, '-', ''),
      COALESCE(new.raw_user_meta_data ->> 'given_name', 'Pending'),
      COALESCE(new.raw_user_meta_data ->> 'family_name', 'Profile')
    WHERE NOT EXISTS (SELECT 1 FROM public.patients p WHERE p.user_id = app_user_id);
  END IF;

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
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_offers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_scheduler_or_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    JOIN public.user_roles ur ON ur.user_id = u.id
    JOIN public.roles r ON r.id = ur.role_id
    WHERE u.auth_subject = (SELECT auth.uid())
      AND r.code IN ('ADMIN', 'SUPERADMIN', 'RECEPTIONIST')
  );
$$;

DROP POLICY IF EXISTS "patients read their patient row" ON public.patients;
CREATE POLICY "patients read their patient row" ON public.patients FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM public.users WHERE auth_subject = (SELECT auth.uid())) OR public.is_scheduler_or_admin());

DROP POLICY IF EXISTS "patients update their patient row" ON public.patients;
CREATE POLICY "patients update their patient row" ON public.patients FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM public.users WHERE auth_subject = (SELECT auth.uid())))
  WITH CHECK (user_id IN (SELECT id FROM public.users WHERE auth_subject = (SELECT auth.uid())));

DROP POLICY IF EXISTS "patients read own appointments" ON public.appointments;
CREATE POLICY "patients read own appointments" ON public.appointments FOR SELECT TO authenticated
  USING (
    patient_id IN (
      SELECT p.id FROM public.patients p JOIN public.users u ON u.id = p.user_id
      WHERE u.auth_subject = (SELECT auth.uid())
    )
    OR doctor_id IN (
      SELECT d.id FROM public.doctors d JOIN public.users u ON u.id = d.user_id
      WHERE u.auth_subject = (SELECT auth.uid())
    )
    OR public.is_scheduler_or_admin()
  );

DROP POLICY IF EXISTS "users read themselves" ON public.users;
CREATE POLICY "users read themselves" ON public.users FOR SELECT TO authenticated
  USING (auth_subject = (SELECT auth.uid()) OR public.is_scheduler_or_admin());

DROP POLICY IF EXISTS "users read own notifications" ON public.notifications;
CREATE POLICY "users read own notifications" ON public.notifications FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM public.users WHERE auth_subject = (SELECT auth.uid())) OR public.is_scheduler_or_admin());

DROP POLICY IF EXISTS "authenticated read departments" ON public.departments;
CREATE POLICY "authenticated read departments" ON public.departments FOR SELECT TO authenticated USING (active = true);

DROP POLICY IF EXISTS "authenticated read doctors" ON public.doctors;
CREATE POLICY "authenticated read doctors" ON public.doctors FOR SELECT TO authenticated USING (active = true);

DROP POLICY IF EXISTS "patients read own payments" ON public.payments;
CREATE POLICY "patients read own payments" ON public.payments FOR SELECT TO authenticated
  USING (
    appointment_id IN (
      SELECT a.id FROM public.appointments a
      JOIN public.patients p ON p.id = a.patient_id
      JOIN public.users u ON u.id = p.user_id
      WHERE u.auth_subject = (SELECT auth.uid())
    )
    OR public.is_scheduler_or_admin()
  );

DROP POLICY IF EXISTS "staff read queue" ON public.queue_entries;
CREATE POLICY "staff read queue" ON public.queue_entries FOR SELECT TO authenticated
  USING (public.is_scheduler_or_admin() OR EXISTS (
    SELECT 1 FROM public.appointments a
    JOIN public.doctors d ON d.id = a.doctor_id
    JOIN public.users u ON u.id = d.user_id
    WHERE a.id = queue_entries.appointment_id AND u.auth_subject = (SELECT auth.uid())
  ));

DROP POLICY IF EXISTS "patients read transfer offers" ON public.transfer_offers;
CREATE POLICY "patients read transfer offers" ON public.transfer_offers FOR SELECT TO authenticated
  USING (
    appointment_id IN (
      SELECT a.id FROM public.appointments a
      JOIN public.patients p ON p.id = a.patient_id
      JOIN public.users u ON u.id = p.user_id
      WHERE u.auth_subject = (SELECT auth.uid())
    )
    OR public.is_scheduler_or_admin()
  );
