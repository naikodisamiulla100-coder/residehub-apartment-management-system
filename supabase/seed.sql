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
    'Water Supply Interruption – Tank Sanitization',
    'Overhead and underground water tank cleaning is scheduled this Saturday from 10:00 AM to 2:00 PM across Block A and Block B. Please store sufficient water beforehand.',
    'water_supply',
    true,
    true,
    CURRENT_DATE,
    CURRENT_DATE + INTERVAL '10 days'
WHERE NOT EXISTS (SELECT 1 FROM public.notices WHERE title = 'Water Supply Interruption – Tank Sanitization');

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
