import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal localStorage polyfill for Node.js integration tests
const memoryStorage = new Map();
globalThis.localStorage = {
    getItem: (k) => (memoryStorage.has(k) ? memoryStorage.get(k) : null),
    setItem: (k, v) => memoryStorage.set(k, String(v)),
    removeItem: (k) => memoryStorage.delete(k),
    clear: () => memoryStorage.clear()
};

import {
    startDemoSession,
    getActiveContext,
    listApartments,
    createApartment,
    listResidents,
    createResident,
    updateResident,
    deleteResident,
    createMaintenanceRequest,
    listMaintenanceRequests,
    updateMaintenanceRequest,
    createNotice,
    listNotices,
    deleteNotice,
    listFacilities,
    createFacilityBooking,
    listFacilityBookings,
    updateFacilityBooking,
    resetDemoSandbox
} from '../js/dataService.js';

test('end-to-end demo CRUD workflow across Admin and Resident roles', async () => {
    memoryStorage.clear();
    resetDemoSandbox();

    // 1. Enter Demo Mode as Admin
    startDemoSession('admin');
    const adminCtx = await getActiveContext();
    assert.equal(adminCtx.mode, 'demo');
    assert.equal(adminCtx.profile.role, 'admin');

    // 2. Create a new Apartment Unit
    const newApt = await createApartment({
        unit_number: 'C-301',
        block: 'Block C',
        floor: 3,
        bedrooms: 2,
        area_sqft: 1250,
        monthly_dues: 210,
        status: 'vacant'
    });
    const apartments = await listApartments();
    assert.ok(apartments.some((a) => a.id === newApt.id && a.unit_number === 'C-301'));

    // 3. Add a Resident and verify apartment auto-transitions from vacant -> occupied
    const newRes = await createResident({
        full_name: 'Kiran Joshi',
        email: 'kiran.joshi@example.com',
        phone: '+1-555-0999',
        apartment_id: newApt.id,
        move_in_date: '2026-12-10',
        emergency_contact: 'Sita Joshi (+1-555-0998)',
        status: 'active'
    });
    const updatedApts = await listApartments();
    const linkedApt = updatedApts.find((a) => a.id === newApt.id);
    assert.equal(linkedApt.status, 'occupied');

    await updateResident(newRes.id, { phone: '+1-555-0888' });
    const residents = await listResidents();
    assert.equal(residents.find((r) => r.id === newRes.id).phone, '+1-555-0888');

    // 4. Publish and delete a Notice
    const notice = await createNotice({
        title: 'Hackathon Demo Alert',
        content: 'Testing noticeboard creation and pinning.',
        category: 'general',
        is_pinned: true,
        author_id: adminCtx.profile.id
    });
    let notices = await listNotices();
    assert.equal(notices[0].id, notice.id);
    await deleteNotice(notice.id);
    notices = await listNotices();
    assert.ok(!notices.some((n) => n.id === notice.id));

    // 5. Switch to Resident role and submit a Maintenance Request
    startDemoSession('resident');
    const resCtx = await getActiveContext();
    assert.equal(resCtx.profile.role, 'resident');

    const req = await createMaintenanceRequest({
        resident_id: resCtx.profile.id,
        apartment_id: resCtx.profile.apartment_id,
        title: 'Balcony door lock sticky',
        category: 'structural',
        priority: 'high',
        description: 'Latch requires force to lock properly from inside.'
    });
    const resReqs = await listMaintenanceRequests(resCtx.profile);
    assert.ok(resReqs.some((r) => r.id === req.id && r.status === 'pending'));

    // 6. Resident creates a Facility Booking, and overlapping slot is rejected
    const facilities = await listFacilities();
    const clubhouse = facilities.find((f) => f.status === 'available');
    assert.ok(clubhouse);

    const booking = await createFacilityBooking({
        facility_id: clubhouse.id,
        resident_id: resCtx.profile.id,
        booking_date: '2026-12-28',
        start_time: '14:00',
        end_time: '16:00',
        guests_count: 6,
        purpose: 'Study group meetup'
    });
    assert.equal(booking.status, 'confirmed');

    await assert.rejects(
        () =>
            createFacilityBooking({
                facility_id: clubhouse.id,
                resident_id: resCtx.profile.id,
                booking_date: '2026-12-28',
                start_time: '15:00',
                end_time: '17:00',
                guests_count: 4,
                purpose: 'Conflicting meetup'
            }),
        /overlaps/i
    );

    // 7. Admin resolves the Maintenance Request & cleans up added resident
    startDemoSession('admin');
    await updateMaintenanceRequest(req.id, {
        status: 'resolved',
        admin_notes: 'Lock oiled and aligned.'
    });
    const allReqs = await listMaintenanceRequests(adminCtx.profile);
    assert.equal(allReqs.find((r) => r.id === req.id).status, 'resolved');

    await updateFacilityBooking(booking.id, { status: 'completed' });
    const allBookings = await listFacilityBookings(adminCtx.profile);
    assert.equal(allBookings.find((b) => b.id === booking.id).status, 'completed');

    await deleteResident(newRes.id);
});
