-- ============================================================================
-- Apartment Management System (Team C3-4)
-- Row Level Security (RLS) Policies + Supabase Storage Buckets
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apartments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
DROP POLICY IF EXISTS "Users view own profile and admins view all" ON public.profiles;
CREATE POLICY "Users view own profile and admins view all"
    ON public.profiles FOR SELECT TO authenticated
    USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users update own profile and admins update all" ON public.profiles;
CREATE POLICY "Users update own profile and admins update all"
    ON public.profiles FOR UPDATE TO authenticated
    USING (id = auth.uid() OR public.is_admin())
    WITH CHECK (id = auth.uid() OR public.is_admin());

-- ============================================================================
-- 2. APARTMENTS
-- ============================================================================
DROP POLICY IF EXISTS "Authenticated users view apartments" ON public.apartments;
CREATE POLICY "Authenticated users view apartments"
    ON public.apartments FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.residents r
            WHERE r.apartment_id = apartments.id AND r.profile_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins manage apartments" ON public.apartments;
CREATE POLICY "Admins manage apartments"
    ON public.apartments FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ============================================================================
-- 3. RESIDENTS
-- ============================================================================
DROP POLICY IF EXISTS "Residents view own record and admins view all" ON public.residents;
CREATE POLICY "Residents view own record and admins view all"
    ON public.residents FOR SELECT TO authenticated
    USING (profile_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Residents update own contact and admins manage all" ON public.residents;
CREATE POLICY "Residents update own contact and admins manage all"
    ON public.residents FOR UPDATE TO authenticated
    USING (profile_id = auth.uid() OR public.is_admin())
    WITH CHECK (profile_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins insert residents" ON public.residents;
CREATE POLICY "Admins insert residents"
    ON public.residents FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete residents" ON public.residents;
CREATE POLICY "Admins delete residents"
    ON public.residents FOR DELETE TO authenticated
    USING (public.is_admin());

-- ============================================================================
-- 4. MAINTENANCE REQUESTS & UPDATES
-- ============================================================================
DROP POLICY IF EXISTS "Residents view own requests and admins view all" ON public.maintenance_requests;
CREATE POLICY "Residents view own requests and admins view all"
    ON public.maintenance_requests FOR SELECT TO authenticated
    USING (profile_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Residents submit own maintenance requests" ON public.maintenance_requests;
CREATE POLICY "Residents submit own maintenance requests"
    ON public.maintenance_requests FOR INSERT TO authenticated
    WITH CHECK (profile_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins update any and residents update own pending" ON public.maintenance_requests;
CREATE POLICY "Admins update any and residents update own pending"
    ON public.maintenance_requests FOR UPDATE TO authenticated
    USING (public.is_admin() OR (profile_id = auth.uid() AND status = 'pending'))
    WITH CHECK (public.is_admin() OR (profile_id = auth.uid() AND status = 'pending'));

DROP POLICY IF EXISTS "Admins delete any and residents delete own pending" ON public.maintenance_requests;
CREATE POLICY "Admins delete any and residents delete own pending"
    ON public.maintenance_requests FOR DELETE TO authenticated
    USING (public.is_admin() OR (profile_id = auth.uid() AND status = 'pending'));

DROP POLICY IF EXISTS "Users view history for accessible requests" ON public.maintenance_updates;
CREATE POLICY "Users view history for accessible requests"
    ON public.maintenance_updates FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.maintenance_requests mr
            WHERE mr.id = maintenance_updates.request_id AND mr.profile_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins insert maintenance updates" ON public.maintenance_updates;
CREATE POLICY "Admins insert maintenance updates"
    ON public.maintenance_updates FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

-- ============================================================================
-- 5. NOTICES
-- ============================================================================
DROP POLICY IF EXISTS "Residents view published notices and admins view all" ON public.notices;
CREATE POLICY "Residents view published notices and admins view all"
    ON public.notices FOR SELECT TO authenticated
    USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage notices" ON public.notices;
CREATE POLICY "Admins manage notices"
    ON public.notices FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ============================================================================
-- 6. FACILITIES & BOOKINGS
-- ============================================================================
DROP POLICY IF EXISTS "Authenticated users view facilities" ON public.facilities;
CREATE POLICY "Authenticated users view facilities"
    ON public.facilities FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Admins manage facilities" ON public.facilities;
CREATE POLICY "Admins manage facilities"
    ON public.facilities FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Residents view own bookings and admins view all" ON public.facility_bookings;
CREATE POLICY "Residents view own bookings and admins view all"
    ON public.facility_bookings FOR SELECT TO authenticated
    USING (profile_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Residents create own facility bookings" ON public.facility_bookings;
CREATE POLICY "Residents create own facility bookings"
    ON public.facility_bookings FOR INSERT TO authenticated
    WITH CHECK (profile_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Residents cancel own bookings and admins update all" ON public.facility_bookings;
CREATE POLICY "Residents cancel own bookings and admins update all"
    ON public.facility_bookings FOR UPDATE TO authenticated
    USING (profile_id = auth.uid() OR public.is_admin())
    WITH CHECK (
        public.is_admin()
        OR (profile_id = auth.uid() AND status IN ('pending', 'cancelled'))
    );

DROP POLICY IF EXISTS "Admins delete facility bookings" ON public.facility_bookings;
CREATE POLICY "Admins delete facility bookings"
    ON public.facility_bookings FOR DELETE TO authenticated
    USING (public.is_admin());

-- ============================================================================
-- 7. NOTIFICATIONS
-- ============================================================================
DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications"
    ON public.notifications FOR SELECT TO authenticated
    USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications"
    ON public.notifications FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins insert notifications" ON public.notifications;
CREATE POLICY "Admins insert notifications"
    ON public.notifications FOR INSERT TO authenticated
    WITH CHECK (public.is_admin() OR user_id = auth.uid());

-- ============================================================================
-- 8. SUPABASE STORAGE BUCKETS & POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
    ('maintenance-attachments', 'maintenance-attachments', true),
    ('notice-attachments', 'notice-attachments', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read maintenance attachments" ON storage.objects;
CREATE POLICY "Public read maintenance attachments"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'maintenance-attachments');

DROP POLICY IF EXISTS "Authenticated upload maintenance attachments" ON storage.objects;
CREATE POLICY "Authenticated upload maintenance attachments"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'maintenance-attachments');

DROP POLICY IF EXISTS "Public read notice attachments" ON storage.objects;
CREATE POLICY "Public read notice attachments"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'notice-attachments');

DROP POLICY IF EXISTS "Admins manage notice attachments" ON storage.objects;
CREATE POLICY "Admins manage notice attachments"
    ON storage.objects FOR ALL TO authenticated
    USING (bucket_id = 'notice-attachments' AND public.is_admin())
    WITH CHECK (bucket_id = 'notice-attachments' AND public.is_admin());
