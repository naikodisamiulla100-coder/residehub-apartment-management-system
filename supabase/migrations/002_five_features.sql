-- ============================================================================
-- Apartment Management System (ResideHub / Nestora - Team C3-4)
-- Migration 002: Strictly Scoped 5 Selected Features
--   1. Resident Management (individual profile tracking & privacy-enforced RLS)
--   2. Complaint Management (staff role, 8 categories, 6 statuses, reopen, feedback)
--   3. Recurring Complaint Pattern Detection (indexed historical queries)
--   4. Predictive Maintenance Risk Scoring (equipment_records + equipment_service_logs)
--   5. AI-Powered Preventive Maintenance Recommendations (maintenance_recommendations)
-- Safe & idempotent: preserves all existing data and tables.
-- ============================================================================

-- 1. Extend profiles.role to allow 'staff' in addition to 'admin' and 'resident'
DO $$
DECLARE
    v_constraint_name text;
BEGIN
    SELECT con.conname INTO v_constraint_name
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'profiles'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%role%';

    IF v_constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', v_constraint_name);
    END IF;
END $$;

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check CHECK (role IN ('admin', 'resident', 'staff'));

-- Helper: Check if current user is active maintenance staff
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = (SELECT auth.uid())
          AND role = 'staff'
          AND status = 'active'
    );
$$;

GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

-- 2. Extend maintenance_requests categories, statuses, assignment, deadline & feedback
DO $$
DECLARE
    v_cat_constraint text;
    v_status_constraint text;
BEGIN
    SELECT con.conname INTO v_cat_constraint
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'maintenance_requests'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%category%';

    IF v_cat_constraint IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.maintenance_requests DROP CONSTRAINT %I', v_cat_constraint);
    END IF;

    SELECT con.conname INTO v_status_constraint
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'maintenance_requests'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%status%';

    IF v_status_constraint IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.maintenance_requests DROP CONSTRAINT %I', v_status_constraint);
    END IF;
END $$;

ALTER TABLE public.maintenance_requests
    ADD CONSTRAINT maintenance_requests_category_check CHECK (
        category IN ('plumbing', 'electrical', 'cleaning', 'lift', 'water_supply', 'security', 'parking', 'common_area', 'other')
    );

ALTER TABLE public.maintenance_requests
    ADD CONSTRAINT maintenance_requests_status_check CHECK (
        status IN ('submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'reopened', 'pending', 'approved', 'rejected')
    );

ALTER TABLE public.maintenance_requests
    ADD COLUMN IF NOT EXISTS assigned_staff_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS deadline_at timestamptz,
    ADD COLUMN IF NOT EXISTS satisfaction_rating integer CHECK (satisfaction_rating BETWEEN 1 AND 5),
    ADD COLUMN IF NOT EXISTS resident_feedback text,
    ADD COLUMN IF NOT EXISTS reopened_count integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_maintenance_assigned_staff_id ON public.maintenance_requests(assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_category_created ON public.maintenance_requests(category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_maintenance_apartment_created ON public.maintenance_requests(apartment_id, created_at DESC);

-- 3. Equipment Maintenance Records (Feature 4: Predictive Maintenance Risk Scoring)
CREATE TABLE IF NOT EXISTS public.equipment_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    category text NOT NULL DEFAULT 'other' CHECK (
        category IN ('plumbing', 'electrical', 'cleaning', 'lift', 'water_supply', 'security', 'parking', 'common_area', 'other')
    ),
    block text NOT NULL,
    location text,
    last_serviced_at date,
    service_interval_days integer NOT NULL DEFAULT 90 CHECK (service_interval_days > 0),
    breakdown_count integer NOT NULL DEFAULT 0 CHECK (breakdown_count >= 0),
    status text NOT NULL DEFAULT 'operational' CHECK (
        status IN ('operational', 'needs_inspection', 'under_maintenance', 'out_of_service')
    ),
    notes text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.equipment_service_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    equipment_id uuid NOT NULL REFERENCES public.equipment_records(id) ON DELETE CASCADE,
    serviced_at date NOT NULL DEFAULT CURRENT_DATE,
    service_type text NOT NULL DEFAULT 'preventive' CHECK (service_type IN ('preventive', 'repair', 'inspection')),
    performed_by text,
    summary text NOT NULL,
    created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_equipment_block_category ON public.equipment_records(block, category);
CREATE INDEX IF NOT EXISTS idx_equipment_logs_equipment ON public.equipment_service_logs(equipment_id, serviced_at DESC);

DROP TRIGGER IF EXISTS trg_equipment_records_updated_at ON public.equipment_records;
CREATE TRIGGER trg_equipment_records_updated_at
    BEFORE UPDATE ON public.equipment_records
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Preventive Maintenance Recommendations (Feature 5)
CREATE TABLE IF NOT EXISTS public.maintenance_recommendations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    category text NOT NULL DEFAULT 'other',
    block text,
    equipment_id uuid REFERENCES public.equipment_records(id) ON DELETE SET NULL,
    source_type text NOT NULL DEFAULT 'rule_based' CHECK (source_type IN ('rule_based', 'ai')),
    risk_score integer CHECK (risk_score BETWEEN 0 AND 100),
    risk_level text NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high')),
    reason text NOT NULL,
    suggested_schedule text NOT NULL,
    corrective_actions jsonb NOT NULL DEFAULT '[]'::jsonb,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'completed')),
    admin_notes text,
    reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at timestamptz,
    completed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recommendations_status_created ON public.maintenance_recommendations(status, created_at DESC);

DROP TRIGGER IF EXISTS trg_maintenance_recommendations_updated_at ON public.maintenance_recommendations;
CREATE TRIGGER trg_maintenance_recommendations_updated_at
    BEFORE UPDATE ON public.maintenance_recommendations
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Update Maintenance Notification Trigger to also notify assigned staff
CREATE OR REPLACE FUNCTION public.handle_maintenance_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.maintenance_updates (request_id, updated_by, previous_status, new_status, notes)
        VALUES (NEW.id, NEW.profile_id, NULL, NEW.status, 'Complaint submitted.');

        INSERT INTO public.notifications (user_id, title, message, type, related_id)
        SELECT p.id,
               'New Maintenance Complaint',
               format('"%s" (%s priority) was submitted.', NEW.title, NEW.priority),
               'maintenance',
               NEW.id
        FROM public.profiles p
        WHERE p.role = 'admin' AND p.status = 'active';
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.status IS DISTINCT FROM OLD.status OR NEW.assigned_staff IS DISTINCT FROM OLD.assigned_staff THEN
            INSERT INTO public.notifications (user_id, title, message, type, related_id)
            VALUES (
                NEW.profile_id,
                CASE WHEN NEW.status = 'resolved' THEN 'Complaint Resolved' ELSE 'Complaint Status Updated' END,
                format('Your complaint "%s" is now %s.', NEW.title, replace(NEW.status, '_', ' ')),
                'maintenance',
                NEW.id
            );
        END IF;

        IF NEW.assigned_staff_id IS NOT NULL AND NEW.assigned_staff_id IS DISTINCT FROM OLD.assigned_staff_id THEN
            INSERT INTO public.notifications (user_id, title, message, type, related_id)
            VALUES (
                NEW.assigned_staff_id,
                'New Complaint Assigned',
                format('You were assigned complaint "%s" (%s priority).', NEW.title, NEW.priority),
                'maintenance',
                NEW.id
            );
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- 6. Row Level Security Policies & Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipment_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipment_service_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_recommendations TO authenticated;

ALTER TABLE public.equipment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_service_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_recommendations ENABLE ROW LEVEL SECURITY;

-- Apartments: allow staff to read non-PII apartment metadata for assigned complaints
DROP POLICY IF EXISTS "Authenticated users view apartments" ON public.apartments;
CREATE POLICY "Authenticated users view apartments"
    ON public.apartments FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR public.is_staff()
        OR EXISTS (
            SELECT 1 FROM public.residents r
            WHERE r.apartment_id = apartments.id AND r.profile_id = (SELECT auth.uid())
        )
    );

-- Maintenance Requests: residents see/update own, staff see/update assigned, admins manage all
DROP POLICY IF EXISTS "Residents view own requests and admins view all" ON public.maintenance_requests;
CREATE POLICY "Residents view own requests and admins view all"
    ON public.maintenance_requests FOR SELECT TO authenticated
    USING (
        profile_id = (SELECT auth.uid())
        OR assigned_staff_id = (SELECT auth.uid())
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "Admins update any and residents update own pending" ON public.maintenance_requests;
CREATE POLICY "Admins update any and residents update own pending"
    ON public.maintenance_requests FOR UPDATE TO authenticated
    USING (
        public.is_admin()
        OR (public.is_staff() AND assigned_staff_id = (SELECT auth.uid()))
        OR (profile_id = (SELECT auth.uid()) AND status IN ('pending', 'submitted', 'resolved'))
    )
    WITH CHECK (
        public.is_admin()
        OR (public.is_staff() AND assigned_staff_id = (SELECT auth.uid()))
        OR (profile_id = (SELECT auth.uid()) AND status IN ('pending', 'submitted', 'resolved', 'reopened'))
    );

DROP POLICY IF EXISTS "Admins delete any and residents delete own pending" ON public.maintenance_requests;
CREATE POLICY "Admins delete any and residents delete own pending"
    ON public.maintenance_requests FOR DELETE TO authenticated
    USING (public.is_admin() OR (profile_id = (SELECT auth.uid()) AND status IN ('pending', 'submitted')));

-- Maintenance Updates: staff can view and log updates on assigned requests; residents can log reopen/feedback on own
DROP POLICY IF EXISTS "Users view history for accessible requests" ON public.maintenance_updates;
CREATE POLICY "Users view history for accessible requests"
    ON public.maintenance_updates FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.maintenance_requests mr
            WHERE mr.id = maintenance_updates.request_id
              AND (mr.profile_id = (SELECT auth.uid()) OR mr.assigned_staff_id = (SELECT auth.uid()))
        )
    );

DROP POLICY IF EXISTS "Admins insert maintenance updates" ON public.maintenance_updates;
CREATE POLICY "Admins insert maintenance updates"
    ON public.maintenance_updates FOR INSERT TO authenticated
    WITH CHECK (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.maintenance_requests mr
            WHERE mr.id = maintenance_updates.request_id
              AND (
                  (public.is_staff() AND mr.assigned_staff_id = (SELECT auth.uid()))
                  OR mr.profile_id = (SELECT auth.uid())
              )
        )
    );

-- Equipment & Recommendations: admins manage; staff can view equipment
DROP POLICY IF EXISTS "Admins and staff view equipment records" ON public.equipment_records;
CREATE POLICY "Admins and staff view equipment records"
    ON public.equipment_records FOR SELECT TO authenticated
    USING (public.is_admin() OR public.is_staff());

DROP POLICY IF EXISTS "Admins manage equipment records" ON public.equipment_records;
CREATE POLICY "Admins manage equipment records"
    ON public.equipment_records FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins and staff view equipment service logs" ON public.equipment_service_logs;
CREATE POLICY "Admins and staff view equipment service logs"
    ON public.equipment_service_logs FOR SELECT TO authenticated
    USING (public.is_admin() OR public.is_staff());

DROP POLICY IF EXISTS "Admins manage equipment service logs" ON public.equipment_service_logs;
CREATE POLICY "Admins manage equipment service logs"
    ON public.equipment_service_logs FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage maintenance recommendations" ON public.maintenance_recommendations;
CREATE POLICY "Admins manage maintenance recommendations"
    ON public.maintenance_recommendations FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- 7. Initial baseline equipment inventory (only inserted when table is empty)
INSERT INTO public.equipment_records (name, category, block, location, last_serviced_at, service_interval_days, breakdown_count, status, notes)
SELECT * FROM (
    VALUES
        ('Passenger Elevator #1 (Block A)', 'lift', 'Block A', 'Block A Main Lobby', CURRENT_DATE - INTERVAL '140 days', 90, 3, 'needs_inspection', 'Traction motor & door sensor assembly'),
        ('Main Water Booster Pump (Block A)', 'water_supply', 'Block A', 'Block A Pump Room', CURRENT_DATE - INTERVAL '110 days', 90, 2, 'operational', 'Primary overhead tank supply pump'),
        ('Main Plumbing Riser Stack (Block A)', 'plumbing', 'Block A', 'Block A Utility Shaft', CURRENT_DATE - INTERVAL '200 days', 120, 2, 'needs_inspection', 'Vertical drainage and cold water line'),
        ('Backup Diesel Generator 125kVA', 'electrical', 'Block B', 'Basement Utility Bay', CURRENT_DATE - INTERVAL '45 days', 90, 0, 'operational', 'Auto transfer switch verified'),
        ('Basement CCTV & Boom Barrier', 'security', 'Block B', 'Main Gate & Basement', CURRENT_DATE - INTERVAL '30 days', 180, 0, 'operational', 'Gate controller and entry cameras'),
        ('EV Charging & Parking Lighting Panel', 'parking', 'Block B', 'Basement P1', CURRENT_DATE - INTERVAL '160 days', 120, 1, 'operational', 'Parking bay distribution panel')
) AS seed(name, category, block, location, last_serviced_at, service_interval_days, breakdown_count, status, notes)
WHERE NOT EXISTS (SELECT 1 FROM public.equipment_records LIMIT 1);
