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
