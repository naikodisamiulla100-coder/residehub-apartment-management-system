// ============================================================================
// ResideHub — Pure Utility & Validation Functions
// Kept free of DOM/browser globals so Node.js unit tests can import directly.
// ============================================================================

export function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function getInitials(name) {
    const clean = String(name || '').trim();
    if (!clean) return 'U';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatCurrency(amount) {
    const num = Number(amount || 0);
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2
    }).format(Number.isFinite(num) ? num : 0);
}

export function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatTime(timeStr) {
    if (!timeStr) return '—';
    const [hStr, mStr] = String(timeStr).split(':');
    const h = Number(hStr);
    const m = Number(mStr || 0);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return String(timeStr);
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function toMinutes(timeStr) {
    if (!timeStr || typeof timeStr !== 'string') return NaN;
    const parts = timeStr.trim().split(':');
    if (parts.length < 2) return NaN;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
        return NaN;
    }
    return h * 60 + m;
}

export function hasTimeOverlap(startA, endA, startB, endB) {
    const a1 = toMinutes(startA);
    const a2 = toMinutes(endA);
    const b1 = toMinutes(startB);
    const b2 = toMinutes(endB);
    if ([a1, a2, b1, b2].some(Number.isNaN)) return false;
    return a1 < b2 && a2 > b1;
}

export function validateBookingInput({
    booking_date,
    start_time,
    end_time,
    guests_count,
    facility,
    existingBookings = [],
    excludeBookingId = null
}) {
    if (!booking_date) return { valid: false, error: 'Please select a booking date.' };
    if (!start_time || !end_time) return { valid: false, error: 'Please provide both start and end times.' };

    const startMin = toMinutes(start_time);
    const endMin = toMinutes(end_time);
    if (Number.isNaN(startMin) || Number.isNaN(endMin)) {
        return { valid: false, error: 'Invalid time format.' };
    }
    if (endMin <= startMin) {
        return { valid: false, error: 'End time must be after start time.' };
    }

    if (facility) {
        if (facility.status && facility.status !== 'available') {
            return { valid: false, error: `Facility is currently ${facility.status} and cannot be booked.` };
        }
        const openMin = toMinutes(facility.open_time);
        const closeMin = toMinutes(facility.close_time);
        if (!Number.isNaN(openMin) && !Number.isNaN(closeMin)) {
            if (startMin < openMin || endMin > closeMin) {
                return {
                    valid: false,
                    error: `Booking must fall within operating hours (${formatTime(facility.open_time)} – ${formatTime(facility.close_time)}).`
                };
            }
        }
        const guests = Number(guests_count || 1);
        if (guests < 1 || (facility.capacity && guests > Number(facility.capacity))) {
            return {
                valid: false,
                error: `Guests count must be between 1 and ${facility.capacity}.`
            };
        }
    }

    const conflict = existingBookings.find((b) => {
        if (excludeBookingId && b.id === excludeBookingId) return false;
        if (b.status && !['confirmed', 'pending'].includes(b.status)) return false;
        if (b.booking_date && b.booking_date !== booking_date) return false;
        return hasTimeOverlap(start_time, end_time, b.start_time, b.end_time);
    });

    if (conflict) {
        return {
            valid: false,
            error: `Time slot overlaps with an existing reservation (${formatTime(conflict.start_time)} – ${formatTime(conflict.end_time)}).`
        };
    }

    return { valid: true, error: null };
}

export function validateApartmentInput({ unit_number, block, floor, bedrooms, area_sqft, monthly_dues }) {
    if (!String(unit_number || '').trim()) return { valid: false, error: 'Unit number is required.' };
    if (!String(block || '').trim()) return { valid: false, error: 'Block name is required.' };
    if (Number(floor) < 0 || !Number.isFinite(Number(floor))) return { valid: false, error: 'Floor must be 0 or greater.' };
    if (Number(bedrooms) < 1 || !Number.isFinite(Number(bedrooms))) return { valid: false, error: 'Bedrooms must be at least 1.' };
    if (Number(area_sqft) < 100 || !Number.isFinite(Number(area_sqft))) return { valid: false, error: 'Area must be at least 100 sq.ft.' };
    if (Number(monthly_dues) < 0 || !Number.isFinite(Number(monthly_dues))) return { valid: false, error: 'Monthly dues cannot be negative.' };
    return { valid: true, error: null };
}

export function validateMaintenanceInput({ title, description, category, priority }) {
    if (String(title || '').trim().length < 3) {
        return { valid: false, error: 'Please enter a descriptive title (at least 3 characters).' };
    }
    if (String(description || '').trim().length < 10) {
        return { valid: false, error: 'Please provide at least 10 characters describing the issue.' };
    }
    const validCategories = ['plumbing', 'electrical', 'hvac', 'appliance', 'structural', 'cleaning', 'other'];
    if (category && !validCategories.includes(category)) {
        return { valid: false, error: 'Invalid maintenance category.' };
    }
    const validPriorities = ['low', 'medium', 'high', 'urgent'];
    if (priority && !validPriorities.includes(priority)) {
        return { valid: false, error: 'Invalid maintenance priority.' };
    }
    return { valid: true, error: null };
}

export function computeDashboardMetrics({ apartments = [], residents = [], requests = [], bookings = [], notices = [] }) {
    const totalApartments = apartments.length;
    const occupiedApartments = apartments.filter((a) => a.status === 'occupied').length;
    const vacantApartments = apartments.filter((a) => a.status === 'vacant').length;
    const maintenanceApartments = apartments.filter((a) => a.status === 'maintenance').length;
    const occupancyRate = totalApartments > 0 ? Math.round((occupiedApartments / totalApartments) * 100) : 0;

    const activeResidents = residents.filter((r) => r.role === 'resident' && r.status === 'active').length;
    const pendingRequests = requests.filter((r) => r.status === 'pending').length;
    const inProgressRequests = requests.filter((r) => r.status === 'in_progress').length;
    const resolvedRequests = requests.filter((r) => r.status === 'resolved').length;
    const rejectedRequests = requests.filter((r) => r.status === 'rejected').length;
    const openRequests = pendingRequests + inProgressRequests;

    const activeBookings = bookings.filter((b) => ['confirmed', 'pending'].includes(b.status)).length;
    const pinnedNotices = notices.filter((n) => n.is_pinned).length;

    return {
        totalApartments,
        occupiedApartments,
        vacantApartments,
        maintenanceApartments,
        occupancyRate,
        activeResidents,
        openRequests,
        pendingRequests,
        inProgressRequests,
        resolvedRequests,
        rejectedRequests,
        activeBookings,
        pinnedNotices
    };
}

export function getStatusBadgeClass(status) {
    switch (String(status || '').toLowerCase()) {
        case 'occupied':
        case 'active':
        case 'resolved':
        case 'available':
        case 'confirmed':
        case 'completed':
            return 'badge-success';
        case 'pending':
        case 'maintenance':
        case 'medium':
            return 'badge-warning';
        case 'in_progress':
        case 'vacant':
        case 'event':
        case 'info':
            return 'badge-info';
        case 'rejected':
        case 'closed':
        case 'cancelled':
        case 'inactive':
        case 'urgent':
        case 'high':
            return 'badge-danger';
        case 'billing':
            return 'badge-primary';
        default:
            return 'badge-neutral';
    }
}

export function formatLabel(text) {
    return String(text || '')
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}
