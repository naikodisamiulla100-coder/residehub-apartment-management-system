// Pure validation, formatting, and calculation helpers

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function isValidPhone(phone) {
  if (!phone) return true; // optional unless required explicitly
  return /^[+\d\s\-()]{7,20}$/.test(String(phone).trim());
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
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

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getInitials(name) {
  const clean = String(name || '').trim();
  if (!clean) return 'U';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function toMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return NaN;
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return NaN;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return NaN;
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

export function validateBookingRequest({
  booking_date,
  start_time,
  end_time,
  guests_count,
  purpose,
  facility,
  existingSlots = []
}) {
  if (!booking_date) return 'Please choose a booking date.';
  const todayStr = new Date().toISOString().slice(0, 10);
  if (booking_date < todayStr) return 'Booking date cannot be in the past.';
  if (!start_time || !end_time) return 'Start and end time are required.';

  const startMin = toMinutes(start_time);
  const endMin = toMinutes(end_time);
  if (Number.isNaN(startMin) || Number.isNaN(endMin)) return 'Invalid time selected.';
  if (endMin <= startMin) return 'End time must be after start time.';
  if (!String(purpose || '').trim()) return 'Please specify the purpose of your booking.';

  if (facility) {
    if (facility.status !== 'available') {
      return `This facility is currently ${facility.status} and cannot be booked.`;
    }
    const openMin = toMinutes(facility.open_time);
    const closeMin = toMinutes(facility.close_time);
    if (!Number.isNaN(openMin) && !Number.isNaN(closeMin)) {
      if (startMin < openMin || endMin > closeMin) {
        return `Booking hours must fall between ${formatTime(facility.open_time)} and ${formatTime(facility.close_time)}.`;
      }
    }
    const guests = Number(guests_count || 1);
    if (guests < 1 || guests > Number(facility.capacity)) {
      return `Guests count must be between 1 and ${facility.capacity}.`;
    }
  }

  const conflict = existingSlots.find((s) =>
    ['pending', 'approved'].includes(s.status) && hasTimeOverlap(start_time, end_time, s.start_time, s.end_time)
  );
  if (conflict) {
    return `Selected time overlaps with an existing reservation (${formatTime(conflict.start_time)} – ${formatTime(conflict.end_time)}).`;
  }

  return null;
}

export const MAINTENANCE_CATEGORIES = [
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'security', label: 'Security' },
  { value: 'lift', label: 'Lift Maintenance' },
  { value: 'water_supply', label: 'Water Supply' },
  { value: 'parking', label: 'Parking' },
  { value: 'common_area', label: 'Common Area' },
  { value: 'other', label: 'Other' }
];

export const MAINTENANCE_WORKFLOW_STATUSES = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'reopened', label: 'Reopened' }
];

export const MAINTENANCE_STATUSES = [
  ...MAINTENANCE_WORKFLOW_STATUSES,
  { value: 'pending', label: 'Pending (Legacy)' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' }
];

export const EQUIPMENT_STATUSES = [
  { value: 'operational', label: 'Operational' },
  { value: 'needs_inspection', label: 'Needs Inspection' },
  { value: 'under_maintenance', label: 'Under Maintenance' },
  { value: 'out_of_service', label: 'Out of Service' }
];

export function isOpenComplaintStatus(status) {
  return !['resolved', 'rejected'].includes(String(status || '').toLowerCase());
}

export function getHomeRouteForRole(role) {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'staff') return '/staff/dashboard';
  return '/resident/dashboard';
}

export const NOTICE_CATEGORIES = [
  { value: 'general', label: 'General' },
  { value: 'water_supply', label: 'Water Supply' },
  { value: 'electricity', label: 'Electricity' },
  { value: 'meeting', label: 'Apartment Meeting' },
  { value: 'event', label: 'Festival / Event' },
  { value: 'parking', label: 'Parking Update' },
  { value: 'security', label: 'Security' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'billing', label: 'Billing' }
];

export const BOOKING_STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' }
];
