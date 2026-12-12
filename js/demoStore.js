// ============================================================================
// ResideHub — Local Demo Sandbox Data Store
// Mirrors Supabase PostgreSQL schema so the entire app works offline/instantly
// before connecting a live Supabase project.
// ============================================================================

const DEMO_DB_KEY = 'residehub_demo_db_v1';

function todayPlus(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
}

function nowIso() {
    return new Date().toISOString();
}

function createId(prefix) {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function createInitialSeed() {
    const apt1 = '11111111-1111-4111-8111-111111111101';
    const apt2 = '11111111-1111-4111-8111-111111111102';
    const apt3 = '11111111-1111-4111-8111-111111111103';
    const apt4 = '11111111-1111-4111-8111-111111111104';
    const apt5 = '11111111-1111-4111-8111-111111111105';
    const apt6 = '11111111-1111-4111-8111-111111111106';

    const adminId = '22222222-2222-4222-8222-222222222201';
    const res1 = '22222222-2222-4222-8222-222222222202';
    const res2 = '22222222-2222-4222-8222-222222222203';
    const res3 = '22222222-2222-4222-8222-222222222204';
    const res4 = '22222222-2222-4222-8222-222222222205';

    const fac1 = '33333333-3333-4333-8333-333333333301';
    const fac2 = '33333333-3333-4333-8333-333333333302';
    const fac3 = '33333333-3333-4333-8333-333333333303';
    const fac4 = '33333333-3333-4333-8333-333333333304';

    return {
        apartments: [
            { id: apt1, unit_number: 'A-101', block: 'Block A', floor: 1, bedrooms: 2, area_sqft: 1150, monthly_dues: 180, status: 'occupied', created_at: nowIso() },
            { id: apt2, unit_number: 'A-102', block: 'Block A', floor: 1, bedrooms: 3, area_sqft: 1450, monthly_dues: 220, status: 'occupied', created_at: nowIso() },
            { id: apt3, unit_number: 'A-201', block: 'Block A', floor: 2, bedrooms: 2, area_sqft: 1150, monthly_dues: 180, status: 'occupied', created_at: nowIso() },
            { id: apt4, unit_number: 'A-202', block: 'Block A', floor: 2, bedrooms: 1, area_sqft: 820, monthly_dues: 140, status: 'vacant', created_at: nowIso() },
            { id: apt5, unit_number: 'B-101', block: 'Block B', floor: 1, bedrooms: 2, area_sqft: 1200, monthly_dues: 190, status: 'occupied', created_at: nowIso() },
            { id: apt6, unit_number: 'B-102', block: 'Block B', floor: 1, bedrooms: 3, area_sqft: 1500, monthly_dues: 230, status: 'maintenance', created_at: nowIso() }
        ],
        profiles: [
            {
                id: adminId,
                user_id: adminId,
                full_name: 'Vikram Patel (Admin)',
                email: 'admin@residehub.demo',
                phone: '+1-555-0100',
                role: 'admin',
                apartment_id: null,
                move_in_date: '2024-01-15',
                emergency_contact: 'Community Office (+1-555-0190)',
                status: 'active',
                created_at: nowIso()
            },
            {
                id: res1,
                user_id: res1,
                full_name: 'Aarav Sharma',
                email: 'aarav.sharma@residehub.demo',
                phone: '+1-555-0101',
                role: 'resident',
                apartment_id: apt1,
                move_in_date: '2025-03-15',
                emergency_contact: 'Meera Sharma (+1-555-0199)',
                status: 'active',
                created_at: nowIso()
            },
            {
                id: res2,
                user_id: res2,
                full_name: 'Priya Nair',
                email: 'priya.nair@residehub.demo',
                phone: '+1-555-0102',
                role: 'resident',
                apartment_id: apt2,
                move_in_date: '2025-06-01',
                emergency_contact: 'Rohan Nair (+1-555-0188)',
                status: 'active',
                created_at: nowIso()
            },
            {
                id: res3,
                user_id: res3,
                full_name: 'Daniel Chen',
                email: 'daniel.chen@residehub.demo',
                phone: '+1-555-0103',
                role: 'resident',
                apartment_id: apt3,
                move_in_date: '2026-01-10',
                emergency_contact: 'Grace Chen (+1-555-0177)',
                status: 'active',
                created_at: nowIso()
            },
            {
                id: res4,
                user_id: res4,
                full_name: 'Elena Rodriguez',
                email: 'elena.rodriguez@residehub.demo',
                phone: '+1-555-0104',
                role: 'resident',
                apartment_id: apt5,
                move_in_date: '2025-09-20',
                emergency_contact: 'Carlos Rodriguez (+1-555-0166)',
                status: 'active',
                created_at: nowIso()
            }
        ],
        maintenance_requests: [
            {
                id: createId('req'),
                resident_id: res1,
                apartment_id: apt1,
                title: 'Kitchen sink faucet slow drip',
                category: 'plumbing',
                priority: 'medium',
                description: 'The cold water tap under the kitchen sink drips steadily even when shut tight.',
                status: 'in_progress',
                admin_notes: 'Plumber scheduled for tomorrow morning at 10:30 AM.',
                created_at: nowIso(),
                updated_at: nowIso()
            },
            {
                id: createId('req'),
                resident_id: res2,
                apartment_id: apt2,
                title: 'Hallway smart intercom screen unresponsive',
                category: 'electrical',
                priority: 'high',
                description: 'Touch panel near main door does not wake up when visitors ring from the lobby.',
                status: 'pending',
                admin_notes: '',
                created_at: nowIso(),
                updated_at: nowIso()
            },
            {
                id: createId('req'),
                resident_id: res1,
                apartment_id: apt1,
                title: 'Bedroom AC filter cleaning',
                category: 'hvac',
                priority: 'low',
                description: 'Annual HVAC filter replacement and vent check requested before summer.',
                status: 'resolved',
                admin_notes: 'Technician replaced filter and verified airflow.',
                created_at: nowIso(),
                updated_at: nowIso()
            }
        ],
        notices: [
            {
                id: createId('not'),
                title: 'Scheduled Water Tank Cleaning – Block A & B',
                content: 'Overhead and underground water tank sanitization will take place this Saturday from 10:00 AM to 2:00 PM. Please store sufficient water in advance.',
                category: 'maintenance',
                is_pinned: true,
                author_id: adminId,
                expires_at: todayPlus(14),
                created_at: nowIso()
            },
            {
                id: createId('not'),
                title: 'Winter Community Potluck & Rooftop Social',
                content: 'Join neighbors at the Grand Clubhouse Lounge this Sunday at 6:00 PM for warm beverages, acoustic music, and our resident mixer.',
                category: 'event',
                is_pinned: false,
                author_id: adminId,
                expires_at: todayPlus(21),
                created_at: nowIso()
            },
            {
                id: createId('not'),
                title: 'Monthly Association Dues Reminder',
                content: 'Monthly maintenance dues are payable by the 5th of every month. Check your unit card on the Dashboard for your unit balance.',
                category: 'billing',
                is_pinned: false,
                author_id: adminId,
                expires_at: todayPlus(30),
                created_at: nowIso()
            }
        ],
        facilities: [
            {
                id: fac1,
                name: 'Grand Clubhouse Lounge',
                description: 'Air-conditioned community hall with seating, projector, and catering counter for private gatherings.',
                location: 'Ground Floor, Central Pavilion',
                capacity: 50,
                open_time: '08:00',
                close_time: '22:00',
                booking_fee: 25,
                status: 'available',
                created_at: nowIso()
            },
            {
                id: fac2,
                name: 'Skyline Fitness Studio',
                description: 'Cardio machines, free weights, and stretching zone overlooking the courtyard.',
                location: '2nd Floor, Block A',
                capacity: 18,
                open_time: '05:30',
                close_time: '22:30',
                booking_fee: 0,
                status: 'available',
                created_at: nowIso()
            },
            {
                id: fac3,
                name: 'Rooftop Terrace & BBQ',
                description: 'Open-air rooftop lounge featuring two gas grills, pergola seating, and skyline views.',
                location: 'Terrace Level, Block B',
                capacity: 25,
                open_time: '10:00',
                close_time: '22:00',
                booking_fee: 15,
                status: 'available',
                created_at: nowIso()
            },
            {
                id: fac4,
                name: 'Olympic Swimming Pool',
                description: 'Heated 25m lap pool with poolside loungers and locker rooms.',
                location: 'Courtyard West',
                capacity: 30,
                open_time: '06:00',
                close_time: '21:00',
                booking_fee: 0,
                status: 'maintenance',
                created_at: nowIso()
            }
        ],
        facility_bookings: [
            {
                id: createId('bk'),
                facility_id: fac1,
                resident_id: res1,
                booking_date: todayPlus(2),
                start_time: '18:00',
                end_time: '20:00',
                purpose: 'Family dinner & celebration',
                guests_count: 10,
                status: 'confirmed',
                created_at: nowIso()
            },
            {
                id: createId('bk'),
                facility_id: fac3,
                resident_id: res3,
                booking_date: todayPlus(4),
                start_time: '17:00',
                end_time: '19:30',
                purpose: 'Weekend rooftop BBQ',
                guests_count: 8,
                status: 'confirmed',
                created_at: nowIso()
            }
        ]
    };
}

export function loadDemoDb() {
    try {
        const raw = localStorage.getItem(DEMO_DB_KEY);
        if (raw) return JSON.parse(raw);
    } catch {
        // Fallback to seed
    }
    const seed = createInitialSeed();
    saveDemoDb(seed);
    return seed;
}

export function saveDemoDb(db) {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
}

export function resetDemoDb() {
    const seed = createInitialSeed();
    saveDemoDb(seed);
    return seed;
}

export function generateDemoId(prefix = 'id') {
    return createId(prefix);
}
