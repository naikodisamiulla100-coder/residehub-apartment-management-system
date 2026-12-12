-- ============================================================================
-- Apartment Management System (Team C3-4)
-- Complete PostgreSQL Schema (9 Tables + Triggers + RPCs)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 User Profiles (Auth accounts for Administrators & Residents)
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name text NOT NULL,
    email text NOT NULL UNIQUE,
    phone text,
    role text NOT NULL DEFAULT 'resident' CHECK (role IN ('admin', 'resident')),
    avatar_url text,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 1.2 Apartments / Units
CREATE TABLE IF NOT EXISTS public.apartments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_number text NOT NULL UNIQUE,
    block text NOT NULL,
    floor integer NOT NULL CHECK (floor >= 0),
    bedrooms integer NOT NULL DEFAULT 2 CHECK (bedrooms > 0),
    area_sqft integer NOT NULL DEFAULT 1100 CHECK (area_sqft > 0),
    monthly_dues numeric(10, 2) NOT NULL DEFAULT 150.00 CHECK (monthly_dues >= 0),
    status text NOT NULL DEFAULT 'vacant' CHECK (status IN ('occupied', 'vacant', 'maintenance')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 1.3 Residents (Residency & Unit Assignment Records)
CREATE TABLE IF NOT EXISTS public.residents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
    full_name text NOT NULL,
    email text NOT NULL UNIQUE,
    phone text,
    apartment_id uuid REFERENCES public.apartments(id) ON DELETE RESTRICT,
    occupancy_type text NOT NULL DEFAULT 'tenant' CHECK (occupancy_type IN ('owner', 'tenant')),
    move_in_date date,
    emergency_contact text,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 1.4 Maintenance Requests
CREATE TABLE IF NOT EXISTS public.maintenance_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    resident_id uuid REFERENCES public.residents(id) ON DELETE SET NULL,
    apartment_id uuid REFERENCES public.apartments(id) ON DELETE RESTRICT,
    title text NOT NULL,
    description text NOT NULL,
    category text NOT NULL DEFAULT 'other' CHECK (
        category IN ('plumbing', 'electrical', 'cleaning', 'lift', 'water_supply', 'security', 'common_area', 'other')
    ),
    priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    attachment_url text,
    status text NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'approved', 'in_progress', 'resolved', 'rejected')
    ),
    assigned_staff text,
    resolution_notes text,
    resolved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 1.5 Maintenance Updates (Audit History & Staff Notes Timeline)
CREATE TABLE IF NOT EXISTS public.maintenance_updates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL REFERENCES public.maintenance_requests(id) ON DELETE CASCADE,
    updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    previous_status text,
    new_status text NOT NULL,
    assigned_staff text,
    notes text,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.6 Notices & Community Announcements
CREATE TABLE IF NOT EXISTS public.notices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    content text NOT NULL,
    category text NOT NULL DEFAULT 'general' CHECK (
        category IN ('general', 'water_supply', 'electricity', 'meeting', 'event', 'parking', 'security', 'maintenance', 'billing')
    ),
    is_important boolean NOT NULL DEFAULT false,
    is_published boolean NOT NULL DEFAULT true,
    publish_date date NOT NULL DEFAULT CURRENT_DATE,
    expires_at date,
    attachment_url text,
    attachment_name text,
    author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 1.7 Facilities / Shared Amenities
CREATE TABLE IF NOT EXISTS public.facilities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    description text NOT NULL,
    location text NOT NULL,
    capacity integer NOT NULL DEFAULT 20 CHECK (capacity > 0),
    open_time time NOT NULL DEFAULT '06:00',
    close_time time NOT NULL DEFAULT '22:00',
    booking_fee numeric(10, 2) NOT NULL DEFAULT 0.00 CHECK (booking_fee >= 0),
    status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance', 'closed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT valid_facility_hours CHECK (close_time > open_time)
);

-- 1.8 Facility Bookings
CREATE TABLE IF NOT EXISTS public.facility_bookings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
    profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    resident_id uuid REFERENCES public.residents(id) ON DELETE SET NULL,
    booking_date date NOT NULL,
    start_time time NOT NULL,
    end_time time NOT NULL,
    purpose text NOT NULL,
    guests_count integer NOT NULL DEFAULT 1 CHECK (guests_count > 0),
    status text NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'approved', 'rejected', 'cancelled', 'completed')
    ),
    admin_remarks text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT valid_booking_hours CHECK (end_time > start_time)
);

-- 1.9 In-App Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title text NOT NULL,
    message text NOT NULL,
    type text NOT NULL DEFAULT 'info' CHECK (type IN ('maintenance', 'notice', 'booking', 'info')),
    related_id uuid,
    is_read boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_apartments_status ON public.apartments(status);
CREATE INDEX IF NOT EXISTS idx_residents_apartment_id ON public.residents(apartment_id);
CREATE INDEX IF NOT EXISTS idx_residents_profile_id ON public.residents(profile_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_profile_id ON public.maintenance_requests(profile_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON public.maintenance_requests(status);
CREATE INDEX IF NOT EXISTS idx_maintenance_created_at ON public.maintenance_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_maintenance_updates_req ON public.maintenance_updates(request_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notices_published_date ON public.notices(is_published, is_important DESC, publish_date DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_facility_date ON public.facility_bookings(facility_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_profile_id ON public.facility_bookings(profile_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);

-- ============================================================================
-- 3. TRIGGERS & BUSINESS LOGIC FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_apartments_updated_at ON public.apartments;
CREATE TRIGGER trg_apartments_updated_at BEFORE UPDATE ON public.apartments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_residents_updated_at ON public.residents;
CREATE TRIGGER trg_residents_updated_at BEFORE UPDATE ON public.residents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_maintenance_updated_at ON public.maintenance_requests;
CREATE TRIGGER trg_maintenance_updated_at BEFORE UPDATE ON public.maintenance_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_notices_updated_at ON public.notices;
CREATE TRIGGER trg_notices_updated_at BEFORE UPDATE ON public.notices FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_facilities_updated_at ON public.facilities;
CREATE TRIGGER trg_facilities_updated_at BEFORE UPDATE ON public.facilities FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.facility_bookings;
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON public.facility_bookings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper: Check if current user is an active administrator
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid()
          AND role = 'admin'
          AND status = 'active'
    );
$$;

-- Prevent residents from escalating their own role or account status
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() IS NULL OR public.is_admin() THEN
        RETURN NEW;
    END IF;

    IF NEW.role IS DISTINCT FROM OLD.role THEN
        RAISE EXCEPTION 'Only administrators can change user roles.';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'Only administrators can change account status.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_fields
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();

-- Prevent unsafe apartment deletion when active residents or maintenance records exist
CREATE OR REPLACE FUNCTION public.prevent_unsafe_apartment_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.residents WHERE apartment_id = OLD.id AND status = 'active') THEN
        RAISE EXCEPTION 'Cannot delete apartment % because an active resident is assigned to it.', OLD.unit_number;
    END IF;

    IF EXISTS (SELECT 1 FROM public.maintenance_requests WHERE apartment_id = OLD.id) THEN
        RAISE EXCEPTION 'Cannot delete apartment % because maintenance records are linked to it.', OLD.unit_number;
    END IF;

    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_unsafe_apartment_delete ON public.apartments;
CREATE TRIGGER trg_prevent_unsafe_apartment_delete
    BEFORE DELETE ON public.apartments
    FOR EACH ROW EXECUTE FUNCTION public.prevent_unsafe_apartment_delete();

-- Validate facility booking operating hours, capacity, and double-booking prevention
CREATE OR REPLACE FUNCTION public.validate_facility_booking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_facility_status text;
    v_open_time time;
    v_close_time time;
    v_capacity integer;
    v_conflict_exists boolean;
BEGIN
    IF NEW.status IN ('cancelled', 'rejected', 'completed') THEN
        RETURN NEW;
    END IF;

    SELECT status, open_time, close_time, capacity
    INTO v_facility_status, v_open_time, v_close_time, v_capacity
    FROM public.facilities
    WHERE id = NEW.facility_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected facility does not exist.';
    END IF;

    IF v_facility_status <> 'available' THEN
        RAISE EXCEPTION 'Facility is currently % and cannot be booked.', v_facility_status;
    END IF;

    IF NEW.start_time < v_open_time OR NEW.end_time > v_close_time THEN
        RAISE EXCEPTION 'Booking hours must fall between % and %.', v_open_time, v_close_time;
    END IF;

    IF NEW.guests_count > v_capacity THEN
        RAISE EXCEPTION 'Guests count (%) exceeds facility capacity (%).', NEW.guests_count, v_capacity;
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.facility_bookings fb
        WHERE fb.facility_id = NEW.facility_id
          AND fb.booking_date = NEW.booking_date
          AND fb.id IS DISTINCT FROM NEW.id
          AND fb.status IN ('pending', 'approved')
          AND NEW.start_time < fb.end_time
          AND NEW.end_time > fb.start_time
    ) INTO v_conflict_exists;

    IF v_conflict_exists THEN
        RAISE EXCEPTION 'This time slot overlaps with an existing reservation.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_facility_booking ON public.facility_bookings;
CREATE TRIGGER trg_validate_facility_booking
    BEFORE INSERT OR UPDATE ON public.facility_bookings
    FOR EACH ROW EXECUTE FUNCTION public.validate_facility_booking();

-- Auto-create profile and link pre-registered resident row on Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_full_name text;
    v_phone text;
BEGIN
    v_full_name := COALESCE(
        NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
        split_part(NEW.email, '@', 1)
    );
    v_phone := NULLIF(trim(NEW.raw_user_meta_data ->> 'phone'), '');

    INSERT INTO public.profiles (id, full_name, email, phone, role, status)
    VALUES (NEW.id, v_full_name, lower(NEW.email), v_phone, 'resident', 'active')
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;

    -- Link any pre-registered resident record matching this email
    UPDATE public.residents
    SET profile_id = NEW.id,
        full_name = COALESCE(NULLIF(full_name, ''), v_full_name),
        phone = COALESCE(phone, v_phone)
    WHERE lower(email) = lower(NEW.email)
      AND profile_id IS NULL;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 4. AUTOMATIC IN-APP NOTIFICATION TRIGGERS
-- ============================================================================

-- Notify resident when maintenance request status changes (and log initial submission)
CREATE OR REPLACE FUNCTION public.handle_maintenance_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.maintenance_updates (request_id, updated_by, previous_status, new_status, notes)
        VALUES (NEW.id, NEW.profile_id, NULL, NEW.status, 'Maintenance request submitted.');

        -- Notify active admins of new complaint
        INSERT INTO public.notifications (user_id, title, message, type, related_id)
        SELECT p.id,
               'New Maintenance Request',
               format('"%s" (%s priority) was submitted.', NEW.title, NEW.priority),
               'maintenance',
               NEW.id
        FROM public.profiles p
        WHERE p.role = 'admin' AND p.status = 'active';
    ELSIF TG_OP = 'UPDATE' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.assigned_staff IS DISTINCT FROM OLD.assigned_staff) THEN
        INSERT INTO public.notifications (user_id, title, message, type, related_id)
        VALUES (
            NEW.profile_id,
            CASE WHEN NEW.status = 'resolved' THEN 'Maintenance Request Resolved' ELSE 'Maintenance Request Updated' END,
            format('Your request "%s" is now %s.', NEW.title, replace(NEW.status, '_', ' ')),
            'maintenance',
            NEW.id
        );
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_maintenance_notifications ON public.maintenance_requests;
CREATE TRIGGER trg_maintenance_notifications
    AFTER INSERT OR UPDATE ON public.maintenance_requests
    FOR EACH ROW EXECUTE FUNCTION public.handle_maintenance_notifications();

-- Notify all active residents when a notice is published
CREATE OR REPLACE FUNCTION public.handle_notice_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.is_published = true AND (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.is_published = false)) THEN
        INSERT INTO public.notifications (user_id, title, message, type, related_id)
        SELECT p.id,
               CASE WHEN NEW.is_important THEN 'Important Notice: ' || NEW.title ELSE 'New Announcement: ' || NEW.title END,
               left(NEW.content, 140),
               'notice',
               NEW.id
        FROM public.profiles p
        WHERE p.role = 'resident' AND p.status = 'active';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notice_notifications ON public.notices;
CREATE TRIGGER trg_notice_notifications
    AFTER INSERT OR UPDATE ON public.notices
    FOR EACH ROW EXECUTE FUNCTION public.handle_notice_notifications();

-- Notify resident on facility booking approval/rejection/cancellation
CREATE OR REPLACE FUNCTION public.handle_booking_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_facility_name text;
BEGIN
    SELECT name INTO v_facility_name FROM public.facilities WHERE id = NEW.facility_id;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.notifications (user_id, title, message, type, related_id)
        SELECT p.id,
               'New Facility Booking Request',
               format('Booking requested for %s on %s.', COALESCE(v_facility_name, 'Facility'), NEW.booking_date),
               'booking',
               NEW.id
        FROM public.profiles p
        WHERE p.role = 'admin' AND p.status = 'active';
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'rejected', 'cancelled') THEN
        INSERT INTO public.notifications (user_id, title, message, type, related_id)
        VALUES (
            NEW.profile_id,
            format('Facility Booking %s', initcap(NEW.status)),
            format('Your reservation for %s on %s has been %s.', COALESCE(v_facility_name, 'Facility'), NEW.booking_date, NEW.status),
            'booking',
            NEW.id
        );
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_notifications ON public.facility_bookings;
CREATE TRIGGER trg_booking_notifications
    AFTER INSERT OR UPDATE ON public.facility_bookings
    FOR EACH ROW EXECUTE FUNCTION public.handle_booking_notifications();

-- Privacy-safe RPC to inspect occupied booking windows without leaking resident details
CREATE OR REPLACE FUNCTION public.get_facility_booked_slots(
    p_facility_id uuid,
    p_booking_date date
)
RETURNS TABLE (
    start_time time,
    end_time time,
    status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT fb.start_time, fb.end_time, fb.status
    FROM public.facility_bookings fb
    WHERE fb.facility_id = p_facility_id
      AND fb.booking_date = p_booking_date
      AND fb.status IN ('pending', 'approved')
    ORDER BY fb.start_time ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_facility_booked_slots(uuid, date) TO authenticated;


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


-- ============================================================================
-- Apartment Management System (Team C3-4)
-- Initial Sample Seed Data (Idempotent)
-- Run AFTER schema.sql and rls_policies.sql
-- ============================================================================

-- 1. Seed Apartments
INSERT INTO public.apartments (unit_number, block, floor, bedrooms, area_sqft, monthly_dues, status)
VALUES
    ('A-101', 'Block A', 1, 2, 1150, 180.00, 'occupied'),
    ('A-102', 'Block A', 1, 3, 1450, 220.00, 'occupied'),
    ('A-201', 'Block A', 2, 2, 1150, 180.00, 'occupied'),
    ('A-202', 'Block A', 2, 1, 820, 140.00, 'vacant'),
    ('B-101', 'Block B', 1, 2, 1200, 190.00, 'occupied'),
    ('B-102', 'Block B', 1, 3, 1500, 230.00, 'vacant'),
    ('B-201', 'Block B', 2, 2, 1200, 190.00, 'maintenance'),
    ('B-301', 'Block B', 3, 3, 1650, 260.00, 'vacant')
ON CONFLICT (unit_number) DO NOTHING;

-- 2. Seed Pre-Registered Residents (auto-linked when resident registers with matching email)
INSERT INTO public.residents (full_name, email, phone, apartment_id, occupancy_type, move_in_date, emergency_contact, status)
SELECT 'Saksham Verma', 'saksham@example.com', '+91-9876501101', a.id, 'owner', '2025-03-15', 'Rakesh Verma (+91-9876501901)', 'active'
FROM public.apartments a WHERE a.unit_number = 'A-101'
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.residents (full_name, email, phone, apartment_id, occupancy_type, move_in_date, emergency_contact, status)
SELECT 'Samarth Kulkarni', 'samarth@example.com', '+91-9876501102', a.id, 'tenant', '2025-06-01', 'Anita Kulkarni (+91-9876501902)', 'active'
FROM public.apartments a WHERE a.unit_number = 'A-102'
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.residents (full_name, email, phone, apartment_id, occupancy_type, move_in_date, emergency_contact, status)
SELECT 'Samiulla Khan', 'samiulla@example.com', '+91-9876501103', a.id, 'owner', '2025-08-10', 'Imran Khan (+91-9876501903)', 'active'
FROM public.apartments a WHERE a.unit_number = 'A-201'
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.residents (full_name, email, phone, apartment_id, occupancy_type, move_in_date, emergency_contact, status)
SELECT 'Sankalp Rao', 'sankalp@example.com', '+91-9876501104', a.id, 'tenant', '2025-11-20', 'Meena Rao (+91-9876501904)', 'active'
FROM public.apartments a WHERE a.unit_number = 'B-101'
ON CONFLICT (email) DO NOTHING;

-- 3. Seed Facilities
INSERT INTO public.facilities (name, description, location, capacity, open_time, close_time, booking_fee, status)
VALUES
    ('Clubhouse Hall', 'Air-conditioned multipurpose hall with projector and seating for community events.', 'Ground Floor, Central Block', 50, '08:00', '22:00', 25.00, 'available'),
    ('Fitness Gym', 'Equipped cardio studio, free weights, and stretching area.', '2nd Floor, Block A', 20, '05:30', '22:30', 0.00, 'available'),
    ('Swimming Pool', 'Temperature-controlled 25m lap pool with poolside lounge.', 'Courtyard West', 30, '06:00', '21:00', 0.00, 'available'),
    ('Sports Court', 'Floodlit badminton and basketball half-court.', 'Outdoor East Wing', 12, '06:00', '21:30', 10.00, 'available'),
    ('Indoor Games Room', 'Table tennis, carrom, chess, and foosball lounge.', '1st Floor, Central Block', 16, '09:00', '22:00', 0.00, 'available'),
    ('Guest Parking Zone', 'Reserved covered visitor parking bays for registered guests.', 'Basement P1', 10, '00:00', '23:59', 5.00, 'available')
ON CONFLICT (name) DO NOTHING;

-- 4. Seed Published Community Notices
INSERT INTO public.notices (title, content, category, is_important, is_published, publish_date, expires_at)
SELECT
    'Water Supply Interruption â€“ Tank Sanitization',
    'Overhead and underground water tank cleaning is scheduled this Saturday from 10:00 AM to 2:00 PM across Block A and Block B. Please store sufficient water beforehand.',
    'water_supply',
    true,
    true,
    CURRENT_DATE,
    CURRENT_DATE + INTERVAL '10 days'
WHERE NOT EXISTS (SELECT 1 FROM public.notices WHERE title = 'Water Supply Interruption â€“ Tank Sanitization');

INSERT INTO public.notices (title, content, category, is_important, is_published, publish_date, expires_at)
SELECT
    'Quarterly Apartment General Body Meeting',
    'All owners and tenants are invited to the Q4 community review meeting in the Clubhouse Hall this Sunday at 11:00 AM to discuss solar lighting and visitor gate security.',
    'meeting',
    false,
    true,
    CURRENT_DATE,
    CURRENT_DATE + INTERVAL '14 days'
WHERE NOT EXISTS (SELECT 1 FROM public.notices WHERE title = 'Quarterly Apartment General Body Meeting');

INSERT INTO public.notices (title, content, category, is_important, is_published, publish_date, expires_at)
SELECT
    'Basement Visitor Parking Sticker Update',
    'Please register guest vehicles via the Facility Desk before arrival. Unregistered vehicles parked overnight in Basement P1 will be flagged by security.',
    'parking',
    false,
    true,
    CURRENT_DATE,
    CURRENT_DATE + INTERVAL '30 days'
WHERE NOT EXISTS (SELECT 1 FROM public.notices WHERE title = 'Basement Visitor Parking Sticker Update');

-- ============================================================================
-- PROMOTE YOUR FIRST ADMINISTRATOR AFTER SIGNING UP IN THE APP:
--   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
-- ============================================================================

