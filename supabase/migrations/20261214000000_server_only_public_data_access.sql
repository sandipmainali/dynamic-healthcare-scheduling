-- Prisma is the only application database client; browser clients use Supabase Auth and Storage.
-- Keep RLS enabled as defense in depth, while denying direct PostgREST table/sequence access.
DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT schemaname, tablename
    FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', target.schemaname, target.tablename);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', 'deny_data_api_access', target.schemaname, target.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
      'deny_data_api_access',
      target.schemaname,
      target.tablename
    );
  END LOOP;
END;
$$;

-- These are the Prisma application tables. Fail closed if this migration runs before
-- the application schema is present or if any expected table misses the browser deny policy.
DO $$
DECLARE
  missing_tables text[];
  missing_policies text[];
BEGIN
  WITH expected(table_name) AS (
    VALUES
      ('users'), ('invitations'), ('roles'), ('user_roles'), ('departments'),
      ('patients'), ('doctors'), ('visit_type_durations'), ('doctor_departments'),
      ('consultation_fees'), ('availability_rules'), ('schedule_blocks'),
      ('appointments'), ('appointment_status_history'), ('transfer_offers'),
      ('intake_files'), ('queue_entries'), ('waitlist_entries'), ('payments'),
      ('notifications'), ('outbox_messages'), ('duration_predictions'), ('audit_logs'),
      ('consultation_notes'), ('medical_documents'), ('trusted_devices'), ('site_settings')
  )
  SELECT array_agg(expected.table_name ORDER BY expected.table_name)
  INTO missing_tables
  FROM expected
  WHERE to_regclass(format('public.%I', expected.table_name)) IS NULL;

  IF missing_tables IS NOT NULL THEN
    RAISE EXCEPTION 'Expected application tables are missing: %', missing_tables;
  END IF;

  WITH expected(table_name) AS (
    VALUES
      ('users'), ('invitations'), ('roles'), ('user_roles'), ('departments'),
      ('patients'), ('doctors'), ('visit_type_durations'), ('doctor_departments'),
      ('consultation_fees'), ('availability_rules'), ('schedule_blocks'),
      ('appointments'), ('appointment_status_history'), ('transfer_offers'),
      ('intake_files'), ('queue_entries'), ('waitlist_entries'), ('payments'),
      ('notifications'), ('outbox_messages'), ('duration_predictions'), ('audit_logs'),
      ('consultation_notes'), ('medical_documents'), ('trusted_devices'), ('site_settings')
  )
  SELECT array_agg(expected.table_name ORDER BY expected.table_name)
  INTO missing_policies
  FROM expected
  JOIN pg_class c ON c.oid = to_regclass(format('public.%I', expected.table_name))
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE NOT c.relrowsecurity
     OR NOT EXISTS (
       SELECT 1
       FROM pg_policies p
       WHERE p.schemaname = 'public'
         AND p.tablename = expected.table_name
         AND p.policyname = 'deny_data_api_access'
         AND p.permissive = 'RESTRICTIVE'
         AND p.cmd = 'ALL'
         AND p.roles::text[] @> ARRAY['anon', 'authenticated']::text[]
         AND p.qual = 'false'
         AND p.with_check = 'false'
     );

  IF missing_policies IS NOT NULL THEN
    RAISE EXCEPTION 'Application tables missing RLS or browser deny policy: %', missing_policies;
  END IF;
END;
$$;

REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND NOT c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'RLS must be enabled on every public table';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND NOT EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = n.nspname
          AND p.tablename = c.relname
          AND p.policyname = 'deny_data_api_access'
          AND p.permissive = 'RESTRICTIVE'
          AND p.cmd = 'ALL'
          AND p.roles::text[] @> ARRAY['anon', 'authenticated']::text[]
          AND p.qual = 'false'
          AND p.with_check = 'false'
      )
  ) THEN
    RAISE EXCEPTION 'Every public table must deny direct browser-role access through RLS';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN (VALUES ('anon'), ('authenticated')) AS browser_role(role_name)
    CROSS JOIN (
      VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
             ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')
    ) AS privilege(privilege_name)
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND has_table_privilege(
        browser_role.role_name,
        format('%I.%I', n.nspname, c.relname),
        privilege.privilege_name
      )
  ) THEN
    RAISE EXCEPTION 'Browser roles must not retain effective privileges on public tables';
  END IF;
END;
$$;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- AAL2 remains required for legacy staff-scoped policies; the restrictive deny policy above
-- prevents browser-role table access even if a permissive policy or grant is added later.
CREATE OR REPLACE FUNCTION public.is_scheduler_or_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.jwt() ->> 'aal' = 'aal2'
    AND EXISTS (
      SELECT 1 FROM public.users u
      JOIN public.user_roles ur ON ur.user_id = u.id
      JOIN public.roles r ON r.id = ur.role_id
      WHERE u.auth_subject = (SELECT auth.uid())
        AND u.status = 'ACTIVE'
        AND r.code IN ('ADMIN', 'SUPERADMIN', 'RECEPTIONIST')
    );
$$;
GRANT EXECUTE ON FUNCTION public.is_scheduler_or_admin() TO authenticated;

DROP POLICY IF EXISTS "patients read their patient row" ON public.patients;
CREATE POLICY "patients read their patient row" ON public.patients FOR SELECT TO authenticated
  USING (
    user_id IN (SELECT id FROM public.users WHERE auth_subject = (SELECT auth.uid()))
    OR public.is_scheduler_or_admin()
  );

DROP POLICY IF EXISTS "patients read own appointments" ON public.appointments;
CREATE POLICY "patients read own appointments" ON public.appointments FOR SELECT TO authenticated
  USING (
    patient_id IN (
      SELECT p.id FROM public.patients p JOIN public.users u ON u.id = p.user_id
      WHERE u.auth_subject = (SELECT auth.uid())
    )
    OR (
      auth.jwt() ->> 'aal' = 'aal2'
      AND doctor_id IN (
        SELECT d.id FROM public.doctors d JOIN public.users u ON u.id = d.user_id
        WHERE u.auth_subject = (SELECT auth.uid())
      )
    )
    OR public.is_scheduler_or_admin()
  );

DROP POLICY IF EXISTS "staff read queue" ON public.queue_entries;
CREATE POLICY "staff read queue" ON public.queue_entries FOR SELECT TO authenticated
  USING (
    public.is_scheduler_or_admin()
    OR (
      auth.jwt() ->> 'aal' = 'aal2'
      AND EXISTS (
        SELECT 1 FROM public.appointments a
        JOIN public.doctors d ON d.id = a.doctor_id
        JOIN public.users u ON u.id = d.user_id
        WHERE a.id = queue_entries.appointment_id AND u.auth_subject = (SELECT auth.uid())
      )
    )
  );
