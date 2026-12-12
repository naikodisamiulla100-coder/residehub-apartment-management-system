// ============================================================================
// ResideHub — Unified Data & Auth Service
// Automatically operates against Live Supabase (PostgreSQL + Auth + RLS)
// when configured, or Local Demo Sandbox when exploring without credentials.
// ============================================================================

import { getSupabaseConfig, saveSupabaseConfig, clearSupabaseConfig } from './config.js';
import { loadDemoDb, saveDemoDb, resetDemoDb, generateDemoId } from './demoStore.js';
import { validateBookingInput } from './utils.js';

const DEMO_SESSION_KEY = 'residehub_demo_role';

let supabaseClient = null;
let cachedConfigKey = '';

function getClient() {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.anonKey) {
        supabaseClient = null;
        cachedConfigKey = '';
        return null;
    }

    if (typeof window === 'undefined' || !window.supabase || typeof window.supabase.createClient !== 'function') {
        return null;
    }

    const key = `${cfg.url}::${cfg.anonKey}`;
    if (!supabaseClient || cachedConfigKey !== key) {
        supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey, {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
            }
        });
        cachedConfigKey = key;
    }
    return supabaseClient;
}

function createEphemeralClient() {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.anonKey || !window.supabase) return null;
    return window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
        }
    });
}

export function isSupabaseConfigured() {
    const cfg = getSupabaseConfig();
    return Boolean(cfg.url && cfg.anonKey);
}

export function isDemoModeActive() {
    return Boolean(localStorage.getItem(DEMO_SESSION_KEY));
}

export function getDemoRole() {
    return localStorage.getItem(DEMO_SESSION_KEY);
}

export function updateSupabaseCredentials(url, anonKey) {
    supabaseClient = null;
    cachedConfigKey = '';
    if (!url || !anonKey) {
        clearSupabaseConfig();
        return null;
    }
    return saveSupabaseConfig(url, anonKey);
}

// ============================================================================
// AUTHENTICATION & SESSION
// ============================================================================

export async function getActiveContext() {
    // 1. Check Demo Mode session first if user explicitly entered Demo Mode
    const demoRole = getDemoRole();
    if (demoRole) {
        const profile = await getDemoProfileByRole(demoRole);
        return { mode: 'demo', session: { demo: true }, profile };
    }

    // 2. Check Live Supabase Auth session
    const client = getClient();
    if (!client) {
        return { mode: 'unauthenticated', session: null, profile: null };
    }

    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    if (sessionErr || !sessionData?.session) {
        return { mode: 'unauthenticated', session: null, profile: null };
    }

    const user = sessionData.session.user;
    const { data: profile, error: profErr } = await client
        .from('profiles')
        .select('*, apartment:apartments(*)')
        .eq('user_id', user.id)
        .maybeSingle();

    if (profErr) {
        throw new Error(profErr.message || 'Unable to load user profile.');
    }

    // Fallback if trigger hasn't populated yet or profile missing
    const resolvedProfile = profile || {
        id: user.id,
        user_id: user.id,
        full_name: user.user_metadata?.full_name || user.email.split('@')[0],
        email: user.email,
        role: 'resident',
        status: 'active',
        apartment: null
    };

    return { mode: 'supabase', session: sessionData.session, profile: resolvedProfile };
}

async function getDemoProfileByRole(role) {
    const db = loadDemoDb();
    const target = role === 'admin'
        ? db.profiles.find((p) => p.role === 'admin')
        : db.profiles.find((p) => p.role === 'resident');

    if (!target) return null;
    const apartment = target.apartment_id
        ? db.apartments.find((a) => a.id === target.apartment_id) || null
        : null;
    return { ...target, apartment };
}

export async function signInWithEmail(email, password) {
    const client = getClient();
    if (!client) {
        throw new Error('Supabase is not configured yet. Click "Supabase Setup" or launch Demo Mode.');
    }

    localStorage.removeItem(DEMO_SESSION_KEY);
    const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);
    return data;
}

export async function signUpResident({ fullName, email, phone, password }) {
    const client = getClient();
    if (!client) {
        throw new Error('Supabase is not configured yet. Click "Supabase Setup" or launch Demo Mode.');
    }

    localStorage.removeItem(DEMO_SESSION_KEY);
    const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: {
            data: {
                full_name: fullName.trim(),
                phone: (phone || '').trim()
            }
        }
    });
    if (error) throw new Error(error.message);
    return data;
}

export function startDemoSession(role = 'admin') {
    localStorage.setItem(DEMO_SESSION_KEY, role === 'admin' ? 'admin' : 'resident');
}

export async function signOutUser() {
    localStorage.removeItem(DEMO_SESSION_KEY);
    const client = getClient();
    if (client) {
        await client.auth.signOut();
    }
}

export function resetDemoSandbox() {
    return resetDemoDb();
}

export async function testSupabaseConnection() {
    const client = getClient();
    if (!client) return { ok: false, message: 'No Supabase URL/Anon Key configured.' };
    const { error } = await client.from('apartments').select('id', { count: 'exact', head: true });
    if (error) {
        // RLS or missing table gives specific feedback
        return { ok: false, message: error.message };
    }
    return { ok: true, message: 'Connected to Supabase PostgreSQL.' };
}

// ============================================================================
// APARTMENTS
// ============================================================================

export async function listApartments() {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        return [...db.apartments].sort((a, b) => a.unit_number.localeCompare(b.unit_number));
    }

    const client = getClient();
    const { data, error } = await client
        .from('apartments')
        .select('*')
        .order('unit_number', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
}

export async function createApartment(payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        if (db.apartments.some((a) => a.unit_number.toLowerCase() === payload.unit_number.trim().toLowerCase())) {
            throw new Error(`Unit ${payload.unit_number} already exists.`);
        }
        const item = {
            id: generateDemoId('apt'),
            unit_number: payload.unit_number.trim(),
            block: payload.block.trim(),
            floor: Number(payload.floor),
            bedrooms: Number(payload.bedrooms),
            area_sqft: Number(payload.area_sqft),
            monthly_dues: Number(payload.monthly_dues),
            status: payload.status || 'vacant',
            created_at: new Date().toISOString()
        };
        db.apartments.push(item);
        saveDemoDb(db);
        return item;
    }

    const client = getClient();
    const { data, error } = await client.from('apartments').insert([payload]).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function updateApartment(id, payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const idx = db.apartments.findIndex((a) => a.id === id);
        if (idx === -1) throw new Error('Apartment not found.');
        db.apartments[idx] = { ...db.apartments[idx], ...payload, updated_at: new Date().toISOString() };
        saveDemoDb(db);
        return db.apartments[idx];
    }

    const client = getClient();
    const { data, error } = await client.from('apartments').update(payload).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function deleteApartment(id) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        db.apartments = db.apartments.filter((a) => a.id !== id);
        db.profiles = db.profiles.map((p) => (p.apartment_id === id ? { ...p, apartment_id: null } : p));
        saveDemoDb(db);
        return true;
    }

    const client = getClient();
    const { error } = await client.from('apartments').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
}

// ============================================================================
// RESIDENTS / PROFILES
// ============================================================================

export async function listResidents() {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        return db.profiles
            .filter((p) => p.role === 'resident')
            .map((p) => ({
                ...p,
                apartment: db.apartments.find((a) => a.id === p.apartment_id) || null
            }))
            .sort((a, b) => a.full_name.localeCompare(b.full_name));
    }

    const client = getClient();
    const { data, error } = await client
        .from('profiles')
        .select('*, apartment:apartments(id, unit_number, block, floor, monthly_dues)')
        .eq('role', 'resident')
        .order('full_name', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
}

export async function createResident(payload) {
    const cleanEmail = payload.email.trim().toLowerCase();

    if (isDemoModeActive()) {
        const db = loadDemoDb();
        if (db.profiles.some((p) => p.email.toLowerCase() === cleanEmail)) {
            throw new Error('A resident with this email already exists.');
        }
        const resident = {
            id: generateDemoId('res'),
            user_id: null,
            full_name: payload.full_name.trim(),
            email: cleanEmail,
            phone: payload.phone?.trim() || '',
            role: 'resident',
            apartment_id: payload.apartment_id || null,
            move_in_date: payload.move_in_date || null,
            emergency_contact: payload.emergency_contact?.trim() || '',
            status: payload.status || 'active',
            created_at: new Date().toISOString()
        };
        db.profiles.push(resident);
        if (resident.apartment_id) {
            const apt = db.apartments.find((a) => a.id === resident.apartment_id);
            if (apt && apt.status === 'vacant') apt.status = 'occupied';
        }
        saveDemoDb(db);
        return resident;
    }

    const client = getClient();
    const insertRow = {
        full_name: payload.full_name.trim(),
        email: cleanEmail,
        phone: payload.phone?.trim() || null,
        role: 'resident',
        apartment_id: payload.apartment_id || null,
        move_in_date: payload.move_in_date || null,
        emergency_contact: payload.emergency_contact?.trim() || null,
        status: payload.status || 'active'
    };

    const { data, error } = await client.from('profiles').insert([insertRow]).select().single();
    if (error) throw new Error(error.message);

    // Optional: if admin provided an initial password, also create Auth login
    // via an ephemeral client so the admin stays signed in.
    if (payload.initial_password && payload.initial_password.length >= 6) {
        const ephemeral = createEphemeralClient();
        if (ephemeral) {
            await ephemeral.auth.signUp({
                email: cleanEmail,
                password: payload.initial_password,
                options: { data: { full_name: insertRow.full_name, phone: insertRow.phone || '' } }
            });
        }
    }

    if (insertRow.apartment_id) {
        await client
            .from('apartments')
            .update({ status: 'occupied' })
            .eq('id', insertRow.apartment_id)
            .eq('status', 'vacant');
    }

    return data;
}

export async function updateResident(id, payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const idx = db.profiles.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error('Resident record not found.');
        db.profiles[idx] = {
            ...db.profiles[idx],
            ...payload,
            updated_at: new Date().toISOString()
        };
        if (payload.apartment_id) {
            const apt = db.apartments.find((a) => a.id === payload.apartment_id);
            if (apt && apt.status === 'vacant') apt.status = 'occupied';
        }
        saveDemoDb(db);
        return db.profiles[idx];
    }

    const client = getClient();
    const { data, error } = await client
        .from('profiles')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
    if (error) throw new Error(error.message);

    if (payload.apartment_id) {
        await client
            .from('apartments')
            .update({ status: 'occupied' })
            .eq('id', payload.apartment_id)
            .eq('status', 'vacant');
    }
    return data;
}

export async function deleteResident(id) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        db.profiles = db.profiles.filter((p) => p.id !== id);
        db.maintenance_requests = db.maintenance_requests.filter((r) => r.resident_id !== id);
        db.facility_bookings = db.facility_bookings.filter((b) => b.resident_id !== id);
        saveDemoDb(db);
        return true;
    }

    const client = getClient();
    const { error } = await client.from('profiles').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
}

export async function updateOwnProfile(id, payload) {
    const safePayload = {
        full_name: payload.full_name?.trim(),
        phone: payload.phone?.trim() || null,
        emergency_contact: payload.emergency_contact?.trim() || null
    };

    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const idx = db.profiles.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error('Profile not found.');
        db.profiles[idx] = { ...db.profiles[idx], ...safePayload };
        saveDemoDb(db);
        return db.profiles[idx];
    }

    const client = getClient();
    const { data, error } = await client
        .from('profiles')
        .update(safePayload)
        .eq('id', id)
        .select('*, apartment:apartments(*)')
        .single();
    if (error) throw new Error(error.message);
    return data;
}

// ============================================================================
// MAINTENANCE REQUESTS
// ============================================================================

export async function listMaintenanceRequests(profile) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const rows = profile.role === 'admin'
            ? db.maintenance_requests
            : db.maintenance_requests.filter((r) => r.resident_id === profile.id);

        return rows
            .map((r) => ({
                ...r,
                resident: db.profiles.find((p) => p.id === r.resident_id) || null,
                apartment: db.apartments.find((a) => a.id === r.apartment_id) || null
            }))
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    const client = getClient();
    let query = client
        .from('maintenance_requests')
        .select('*, resident:profiles(id, full_name, email), apartment:apartments(id, unit_number, block)')
        .order('created_at', { ascending: false });

    if (profile.role !== 'admin') {
        query = query.eq('resident_id', profile.id);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data || [];
}

export async function createMaintenanceRequest(payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const item = {
            id: generateDemoId('req'),
            resident_id: payload.resident_id,
            apartment_id: payload.apartment_id || null,
            title: payload.title.trim(),
            category: payload.category || 'other',
            priority: payload.priority || 'medium',
            description: payload.description.trim(),
            status: 'pending',
            admin_notes: '',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };
        db.maintenance_requests.unshift(item);
        saveDemoDb(db);
        return item;
    }

    const client = getClient();
    const { data, error } = await client.from('maintenance_requests').insert([payload]).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function updateMaintenanceRequest(id, payload) {
    const patch = {
        ...payload,
        resolved_at: payload.status === 'resolved' ? new Date().toISOString() : undefined
    };

    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const idx = db.maintenance_requests.findIndex((r) => r.id === id);
        if (idx === -1) throw new Error('Maintenance request not found.');
        db.maintenance_requests[idx] = {
            ...db.maintenance_requests[idx],
            ...patch,
            updated_at: new Date().toISOString()
        };
        saveDemoDb(db);
        return db.maintenance_requests[idx];
    }

    const client = getClient();
    const { data, error } = await client
        .from('maintenance_requests')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
    if (error) throw new Error(error.message);
    return data;
}

export async function deleteMaintenanceRequest(id) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        db.maintenance_requests = db.maintenance_requests.filter((r) => r.id !== id);
        saveDemoDb(db);
        return true;
    }

    const client = getClient();
    const { error } = await client.from('maintenance_requests').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
}

// ============================================================================
// NOTICES & ANNOUNCEMENTS
// ============================================================================

export async function listNotices() {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        return [...db.notices].sort((a, b) => {
            if (Boolean(b.is_pinned) !== Boolean(a.is_pinned)) {
                return Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
            }
            return new Date(b.created_at) - new Date(a.created_at);
        });
    }

    const client = getClient();
    const { data, error } = await client
        .from('notices')
        .select('*, author:profiles(full_name)')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
}

export async function createNotice(payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const item = {
            id: generateDemoId('not'),
            title: payload.title.trim(),
            content: payload.content.trim(),
            category: payload.category || 'general',
            is_pinned: Boolean(payload.is_pinned),
            author_id: payload.author_id || null,
            expires_at: payload.expires_at || null,
            created_at: new Date().toISOString()
        };
        db.notices.unshift(item);
        saveDemoDb(db);
        return item;
    }

    const client = getClient();
    const { data, error } = await client.from('notices').insert([payload]).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function updateNotice(id, payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const idx = db.notices.findIndex((n) => n.id === id);
        if (idx === -1) throw new Error('Notice not found.');
        db.notices[idx] = { ...db.notices[idx], ...payload, updated_at: new Date().toISOString() };
        saveDemoDb(db);
        return db.notices[idx];
    }

    const client = getClient();
    const { data, error } = await client.from('notices').update(payload).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function deleteNotice(id) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        db.notices = db.notices.filter((n) => n.id !== id);
        saveDemoDb(db);
        return true;
    }

    const client = getClient();
    const { error } = await client.from('notices').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
}

// ============================================================================
// FACILITIES & BOOKINGS
// ============================================================================

export async function listFacilities() {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        return [...db.facilities].sort((a, b) => a.name.localeCompare(b.name));
    }

    const client = getClient();
    const { data, error } = await client.from('facilities').select('*').order('name', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
}

export async function createFacility(payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const item = {
            id: generateDemoId('fac'),
            name: payload.name.trim(),
            description: payload.description.trim(),
            location: payload.location.trim(),
            capacity: Number(payload.capacity),
            open_time: payload.open_time,
            close_time: payload.close_time,
            booking_fee: Number(payload.booking_fee || 0),
            status: payload.status || 'available',
            created_at: new Date().toISOString()
        };
        db.facilities.push(item);
        saveDemoDb(db);
        return item;
    }

    const client = getClient();
    const { data, error } = await client.from('facilities').insert([payload]).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function updateFacility(id, payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const idx = db.facilities.findIndex((f) => f.id === id);
        if (idx === -1) throw new Error('Facility not found.');
        db.facilities[idx] = { ...db.facilities[idx], ...payload, updated_at: new Date().toISOString() };
        saveDemoDb(db);
        return db.facilities[idx];
    }

    const client = getClient();
    const { data, error } = await client.from('facilities').update(payload).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function deleteFacility(id) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        db.facilities = db.facilities.filter((f) => f.id !== id);
        db.facility_bookings = db.facility_bookings.filter((b) => b.facility_id !== id);
        saveDemoDb(db);
        return true;
    }

    const client = getClient();
    const { error } = await client.from('facilities').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
}

export async function listFacilityBookings(profile) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const rows = profile.role === 'admin'
            ? db.facility_bookings
            : db.facility_bookings.filter((b) => b.resident_id === profile.id);

        return rows
            .map((b) => ({
                ...b,
                facility: db.facilities.find((f) => f.id === b.facility_id) || null,
                resident: db.profiles.find((p) => p.id === b.resident_id) || null
            }))
            .sort((a, b) => (a.booking_date < b.booking_date ? 1 : -1));
    }

    const client = getClient();
    let query = client
        .from('facility_bookings')
        .select('*, facility:facilities(id, name, location), resident:profiles(id, full_name, email)')
        .order('booking_date', { ascending: false })
        .order('start_time', { ascending: true });

    if (profile.role !== 'admin') {
        query = query.eq('resident_id', profile.id);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data || [];
}

export async function getBookedSlots(facilityId, bookingDate) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        return db.facility_bookings
            .filter(
                (b) =>
                    b.facility_id === facilityId &&
                    b.booking_date === bookingDate &&
                    ['confirmed', 'pending'].includes(b.status)
            )
            .map((b) => ({ start_time: b.start_time, end_time: b.end_time, status: b.status }))
            .sort((a, b) => a.start_time.localeCompare(b.start_time));
    }

    const client = getClient();
    const { data, error } = await client.rpc('get_facility_booked_slots', {
        p_facility_id: facilityId,
        p_booking_date: bookingDate
    });
    if (error) throw new Error(error.message);
    return data || [];
}

export async function createFacilityBooking(payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const facility = db.facilities.find((f) => f.id === payload.facility_id);
        const existingBookings = db.facility_bookings.filter(
            (b) => b.facility_id === payload.facility_id && b.booking_date === payload.booking_date
        );

        const check = validateBookingInput({
            booking_date: payload.booking_date,
            start_time: payload.start_time,
            end_time: payload.end_time,
            guests_count: payload.guests_count,
            facility,
            existingBookings
        });
        if (!check.valid) throw new Error(check.error);

        const item = {
            id: generateDemoId('bk'),
            facility_id: payload.facility_id,
            resident_id: payload.resident_id,
            booking_date: payload.booking_date,
            start_time: payload.start_time,
            end_time: payload.end_time,
            purpose: payload.purpose.trim(),
            guests_count: Number(payload.guests_count || 1),
            status: 'confirmed',
            created_at: new Date().toISOString()
        };
        db.facility_bookings.unshift(item);
        saveDemoDb(db);
        return item;
    }

    const client = getClient();
    const { data, error } = await client.from('facility_bookings').insert([payload]).select().single();
    if (error) throw new Error(error.message);
    return data;
}

export async function updateFacilityBooking(id, payload) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        const idx = db.facility_bookings.findIndex((b) => b.id === id);
        if (idx === -1) throw new Error('Booking not found.');
        db.facility_bookings[idx] = { ...db.facility_bookings[idx], ...payload, updated_at: new Date().toISOString() };
        saveDemoDb(db);
        return db.facility_bookings[idx];
    }

    const client = getClient();
    const { data, error } = await client
        .from('facility_bookings')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
    if (error) throw new Error(error.message);
    return data;
}

export async function deleteFacilityBooking(id) {
    if (isDemoModeActive()) {
        const db = loadDemoDb();
        db.facility_bookings = db.facility_bookings.filter((b) => b.id !== id);
        saveDemoDb(db);
        return true;
    }

    const client = getClient();
    const { error } = await client.from('facility_bookings').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
}
