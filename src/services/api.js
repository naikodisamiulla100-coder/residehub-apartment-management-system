import { supabase, uploadToStorage } from '../lib/supabaseClient';
import { createClient } from '@supabase/supabase-js';

function isMissingSchemaError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return (
    err?.code === '42P01' ||
    err?.code === 'PGRST204' ||
    err?.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the') ||
    msg.includes('schema cache')
  );
}

function ensureClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.');
  }
  return supabase;
}

// ============================================================================
// APARTMENTS
// ============================================================================
export async function fetchApartments() {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('apartments')
    .select('*, residents(id, full_name, email, phone, occupancy_type, status)')
    .order('unit_number', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createApartment(payload) {
  const sb = ensureClient();
  const { data, error } = await sb.from('apartments').insert([payload]).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateApartment(id, payload) {
  const sb = ensureClient();
  const { data, error } = await sb.from('apartments').update(payload).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteApartment(id) {
  const sb = ensureClient();
  const { error } = await sb.from('apartments').delete().eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}

// ============================================================================
// RESIDENTS & USER PROFILES
// ============================================================================
export async function fetchResidents() {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('residents')
    .select('*, apartment:apartments(id, unit_number, block, floor, status)')
    .order('full_name', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createResident(payload) {
  const sb = ensureClient();
  const cleanEmail = payload.email.trim().toLowerCase();

  const row = {
    full_name: payload.full_name.trim(),
    email: cleanEmail,
    phone: payload.phone?.trim() || null,
    apartment_id: payload.apartment_id || null,
    occupancy_type: payload.occupancy_type || 'tenant',
    move_in_date: payload.move_in_date || null,
    emergency_contact: payload.emergency_contact?.trim() || null,
    status: payload.status || 'active'
  };

  const { data, error } = await sb.from('residents').insert([row]).select().single();
  if (error) throw new Error(error.message);

  // If assigned to a vacant apartment, mark apartment occupied
  if (row.apartment_id && row.status === 'active') {
    await sb
      .from('apartments')
      .update({ status: 'occupied' })
      .eq('id', row.apartment_id)
      .eq('status', 'vacant');
  }

  // Optional: If admin supplied an initial password, provision Auth login via ephemeral client
  if (payload.initial_password && payload.initial_password.length >= 6) {
    const url = import.meta.env.VITE_SUPABASE_URL?.trim();
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
    if (url && key) {
      const ephemeral = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
      await ephemeral.auth.signUp({
        email: cleanEmail,
        password: payload.initial_password,
        options: { data: { full_name: row.full_name, phone: row.phone || '' } }
      });
    }
  }

  return data;
}

export async function updateResident(id, payload) {
  const sb = ensureClient();
  const { data, error } = await sb.from('residents').update(payload).eq('id', id).select().single();
  if (error) throw new Error(error.message);

  if (payload.apartment_id && payload.status !== 'inactive') {
    await sb
      .from('apartments')
      .update({ status: 'occupied' })
      .eq('id', payload.apartment_id)
      .eq('status', 'vacant');
  }

  // Keep linked auth profile status synchronized when resident is activated/deactivated
  if (payload.status && data?.profile_id) {
    await sb.from('profiles').update({ status: payload.status }).eq('id', data.profile_id);
  }
  return data;
}

export async function deleteResident(id) {
  const sb = ensureClient();
  const { error } = await sb.from('residents').delete().eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}

export async function fetchAllProfiles() {
  const sb = ensureClient();
  const { data, error } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function fetchStaffProfiles() {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('profiles')
    .select('id, full_name, email, phone, status')
    .eq('role', 'staff')
    .eq('status', 'active')
    .order('full_name', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function updateProfileById(id, payload) {
  const sb = ensureClient();
  const { data, error } = await sb.from('profiles').update(payload).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateResidentOwnContact(residentId, payload) {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('residents')
    .update({
      full_name: payload.full_name,
      phone: payload.phone,
      emergency_contact: payload.emergency_contact
    })
    .eq('id', residentId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// ============================================================================
// MAINTENANCE REQUESTS & HISTORY
// ============================================================================
export async function fetchMaintenanceRequests({ isAdmin, role, userId }) {
  const sb = ensureClient();
  let query = sb
    .from('maintenance_requests')
    .select(`
      *,
      profile:profiles!profile_id(id, full_name, email, phone),
      apartment:apartments(id, unit_number, block, floor),
      updates:maintenance_updates(id, previous_status, new_status, assigned_staff, notes, created_at, updater:profiles!updated_by(full_name))
    `)
    .order('created_at', { ascending: false });

  if (!isAdmin && role !== 'admin') {
    if (role === 'staff') {
      query = query.eq('assigned_staff_id', userId);
    } else {
      query = query.eq('profile_id', userId);
    }
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createMaintenanceRequest({
  profile_id,
  resident_id,
  apartment_id,
  title,
  description,
  category,
  priority,
  attachmentFile
}) {
  const sb = ensureClient();
  let attachment_url = null;

  if (attachmentFile) {
    const uploaded = await uploadToStorage('maintenance-attachments', attachmentFile, profile_id);
    attachment_url = uploaded.publicUrl;
  }

  const basePayload = {
    profile_id,
    resident_id: resident_id || null,
    apartment_id: apartment_id || null,
    title: title.trim(),
    description: description.trim(),
    category,
    priority,
    attachment_url,
    status: 'submitted'
  };

  let { data, error } = await sb
    .from('maintenance_requests')
    .insert([basePayload])
    .select()
    .single();

  // Compatibility fallback if 002_five_features.sql hasn't been executed on Supabase yet
  if (error && String(error.message || '').toLowerCase().includes('status_check')) {
    const retry = await sb
      .from('maintenance_requests')
      .insert([{ ...basePayload, status: 'pending' }])
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(error.message);
  return data;
}

export async function updateMaintenanceStatus({
  requestId,
  previousStatus,
  newStatus,
  assignedStaff,
  assignedStaffId,
  deadlineAt,
  resolutionNotes,
  updatedBy
}) {
  const sb = ensureClient();
  const corePatch = {
    status: newStatus,
    assigned_staff: assignedStaff?.trim() || null,
    resolution_notes: resolutionNotes?.trim() || null,
    resolved_at: newStatus === 'resolved' ? new Date().toISOString() : null
  };

  const extendedPatch = {
    ...corePatch,
    ...(assignedStaffId !== undefined ? { assigned_staff_id: assignedStaffId || null } : {}),
    ...(deadlineAt !== undefined ? { deadline_at: deadlineAt || null } : {})
  };

  let { data, error } = await sb
    .from('maintenance_requests')
    .update(extendedPatch)
    .eq('id', requestId)
    .select()
    .single();

  if (error && isMissingSchemaError(error)) {
    const retry = await sb
      .from('maintenance_requests')
      .update(corePatch)
      .eq('id', requestId)
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(error.message);

  // Append timeline record to maintenance_updates
  const { error: histErr } = await sb.from('maintenance_updates').insert([
    {
      request_id: requestId,
      updated_by: updatedBy,
      previous_status: previousStatus,
      new_status: newStatus,
      assigned_staff: corePatch.assigned_staff,
      notes: corePatch.resolution_notes || `Status changed to ${newStatus.replace(/_/g, ' ')}`
    }
  ]);

  if (histErr) {
    console.error('Failed to record maintenance update history:', histErr.message);
  }

  return data;
}

export async function reopenMaintenanceRequest({
  requestId,
  previousStatus,
  reason,
  updatedBy,
  currentReopenedCount = 0
}) {
  const sb = ensureClient();
  const cleanReason = String(reason || '').trim();
  const { data, error } = await sb
    .from('maintenance_requests')
    .update({
      status: 'reopened',
      resolved_at: null,
      reopened_count: Number(currentReopenedCount || 0) + 1
    })
    .eq('id', requestId)
    .select()
    .single();

  if (error) {
    if (String(error.message || '').toLowerCase().includes('check') || isMissingSchemaError(error)) {
      throw new Error('Please run supabase/migrations/002_five_features.sql in Supabase SQL Editor to enable complaint reopening.');
    }
    throw new Error(error.message);
  }

  await sb.from('maintenance_updates').insert([
    {
      request_id: requestId,
      updated_by: updatedBy,
      previous_status: previousStatus,
      new_status: 'reopened',
      notes: `Reopened by resident: ${cleanReason}`
    }
  ]);

  return data;
}

export async function submitComplaintFeedback({
  requestId,
  rating,
  feedback,
  updatedBy
}) {
  const sb = ensureClient();
  const cleanFeedback = String(feedback || '').trim();
  const { data, error } = await sb
    .from('maintenance_requests')
    .update({
      satisfaction_rating: Number(rating),
      resident_feedback: cleanFeedback || null
    })
    .eq('id', requestId)
    .select()
    .single();

  if (error) {
    if (isMissingSchemaError(error)) {
      throw new Error('Please run supabase/migrations/002_five_features.sql in Supabase SQL Editor to enable complaint feedback ratings.');
    }
    throw new Error(error.message);
  }

  await sb.from('maintenance_updates').insert([
    {
      request_id: requestId,
      updated_by: updatedBy,
      previous_status: 'resolved',
      new_status: 'resolved',
      notes: `Resident Feedback (${rating}/5): ${cleanFeedback || 'Rated resolution quality.'}`
    }
  ]);

  return data;
}

export async function deleteMaintenanceRequest(id) {
  const sb = ensureClient();
  const { error } = await sb.from('maintenance_requests').delete().eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}

// ============================================================================
// NOTICES & ANNOUNCEMENTS
// ============================================================================
export async function fetchNotices({ onlyPublished = false } = {}) {
  const sb = ensureClient();
  let query = sb
    .from('notices')
    .select('*, author:profiles(full_name)')
    .order('is_important', { ascending: false })
    .order('publish_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (onlyPublished) {
    query = query.eq('is_published', true);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createNotice(payload, attachmentFile) {
  const sb = ensureClient();
  let attachment_url = null;
  let attachment_name = null;

  if (attachmentFile) {
    const uploaded = await uploadToStorage('notice-attachments', attachmentFile, 'notices');
    attachment_url = uploaded.publicUrl;
    attachment_name = uploaded.fileName;
  }

  const { data, error } = await sb
    .from('notices')
    .insert([{ ...payload, attachment_url, attachment_name }])
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function updateNotice(id, payload, attachmentFile) {
  const sb = ensureClient();
  const patch = { ...payload };

  if (attachmentFile) {
    const uploaded = await uploadToStorage('notice-attachments', attachmentFile, 'notices');
    patch.attachment_url = uploaded.publicUrl;
    patch.attachment_name = uploaded.fileName;
  }

  const { data, error } = await sb.from('notices').update(patch).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteNotice(id) {
  const sb = ensureClient();
  const { error } = await sb.from('notices').delete().eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}

// ============================================================================
// FACILITIES & BOOKINGS
// ============================================================================
export async function fetchFacilities() {
  const sb = ensureClient();
  const { data, error } = await sb.from('facilities').select('*').order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createFacility(payload) {
  const sb = ensureClient();
  const { data, error } = await sb.from('facilities').insert([payload]).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateFacility(id, payload) {
  const sb = ensureClient();
  const { data, error } = await sb.from('facilities').update(payload).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteFacility(id) {
  const sb = ensureClient();
  const { error } = await sb.from('facilities').delete().eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}

export async function fetchFacilityBookings({ isAdmin, userId }) {
  const sb = ensureClient();
  let query = sb
    .from('facility_bookings')
    .select('*, facility:facilities(id, name, location, booking_fee), profile:profiles(id, full_name, email)')
    .order('booking_date', { ascending: false })
    .order('start_time', { ascending: true });

  if (!isAdmin) {
    query = query.eq('profile_id', userId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function fetchBookedSlots(facilityId, bookingDate) {
  const sb = ensureClient();
  const { data, error } = await sb.rpc('get_facility_booked_slots', {
    p_facility_id: facilityId,
    p_booking_date: bookingDate
  });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createFacilityBooking(payload) {
  const sb = ensureClient();
  const { data, error } = await sb.from('facility_bookings').insert([payload]).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateFacilityBooking(id, payload) {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('facility_bookings')
    .update(payload)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// ============================================================================
// IN-APP NOTIFICATIONS
// ============================================================================
export async function fetchNotifications(userId) {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function markNotificationRead(id) {
  const sb = ensureClient();
  const { error } = await sb.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead(userId) {
  const sb = ensureClient();
  const { error } = await sb
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw new Error(error.message);
}

// ============================================================================
// EQUIPMENT MAINTENANCE RECORDS (Feature 4: Predictive Risk Scoring)
// ============================================================================
export async function fetchEquipmentRecords() {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('equipment_records')
    .select('*')
    .order('block', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    if (isMissingSchemaError(error)) {
      return { records: [], migrationRequired: true };
    }
    throw new Error(error.message);
  }
  return { records: data || [], migrationRequired: false };
}

export async function createEquipmentRecord(payload) {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('equipment_records')
    .insert([
      {
        name: payload.name.trim(),
        category: payload.category,
        block: payload.block.trim(),
        location: payload.location?.trim() || null,
        last_serviced_at: payload.last_serviced_at || null,
        service_interval_days: Number(payload.service_interval_days || 90),
        breakdown_count: Number(payload.breakdown_count || 0),
        status: payload.status || 'operational',
        notes: payload.notes?.trim() || null
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateEquipmentRecord(id, payload) {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('equipment_records')
    .update({
      ...payload,
      service_interval_days:
        payload.service_interval_days !== undefined ? Number(payload.service_interval_days) : undefined,
      breakdown_count:
        payload.breakdown_count !== undefined ? Number(payload.breakdown_count) : undefined
    })
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteEquipmentRecord(id) {
  const sb = ensureClient();
  const { error } = await sb.from('equipment_records').delete().eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}

export async function fetchEquipmentServiceLogs(equipmentId) {
  const sb = ensureClient();
  let query = sb
    .from('equipment_service_logs')
    .select('*')
    .order('serviced_at', { ascending: false })
    .order('created_at', { ascending: false });
  if (equipmentId) {
    query = query.eq('equipment_id', equipmentId);
  }
  const { data, error } = await query;
  if (error) {
    if (isMissingSchemaError(error)) return [];
    throw new Error(error.message);
  }
  return data || [];
}

export async function logEquipmentService({
  equipment,
  serviced_at,
  service_type,
  performed_by,
  summary,
  created_by
}) {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('equipment_service_logs')
    .insert([
      {
        equipment_id: equipment.id,
        serviced_at,
        service_type,
        performed_by: performed_by?.trim() || null,
        summary: summary.trim(),
        created_by
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);

  const nextBreakdowns =
    service_type === 'repair' ? Number(equipment.breakdown_count || 0) + 1 : Number(equipment.breakdown_count || 0);
  const nextStatus = service_type === 'repair' ? 'operational' : equipment.status === 'out_of_service' ? equipment.status : 'operational';

  await sb
    .from('equipment_records')
    .update({
      last_serviced_at: serviced_at,
      breakdown_count: nextBreakdowns,
      status: nextStatus
    })
    .eq('id', equipment.id);

  return data;
}

// ============================================================================
// PREVENTIVE MAINTENANCE RECOMMENDATIONS (Feature 5)
// ============================================================================
export async function fetchMaintenanceRecommendations() {
  const sb = ensureClient();
  const { data, error } = await sb
    .from('maintenance_recommendations')
    .select('*, equipment:equipment_records(id, name, block, category)')
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) {
      return { recommendations: [], migrationRequired: true };
    }
    throw new Error(error.message);
  }
  return { recommendations: data || [], migrationRequired: false };
}

export async function saveMaintenanceRecommendations(candidates) {
  const sb = ensureClient();
  const { data: existing } = await sb
    .from('maintenance_recommendations')
    .select('title, category, block, status')
    .in('status', ['pending', 'accepted']);

  const activeKeys = new Set(
    (existing || []).map(
      (r) => `${(r.title || '').toLowerCase()}::${r.category || ''}::${(r.block || '').toLowerCase()}`
    )
  );

  const toInsert = candidates
    .filter((c) => {
      const key = `${(c.title || '').toLowerCase()}::${c.category || ''}::${(c.block || '').toLowerCase()}`;
      return !activeKeys.has(key);
    })
    .map((c) => ({
      title: c.title,
      category: c.category || 'other',
      block: c.block || null,
      equipment_id: c.equipment_id || null,
      source_type: c.source_type || 'rule_based',
      risk_score: c.risk_score ?? null,
      risk_level: c.risk_level || 'medium',
      reason: c.reason,
      suggested_schedule: c.suggested_schedule,
      corrective_actions: c.corrective_actions || [],
      status: 'pending'
    }));

  if (toInsert.length === 0) {
    return [];
  }

  const { data, error } = await sb.from('maintenance_recommendations').insert(toInsert).select();
  if (error) throw new Error(error.message);
  return data || [];
}

export async function updateRecommendationStatus({ id, status, admin_notes, reviewed_by }) {
  const sb = ensureClient();
  const patch = {
    status,
    admin_notes: admin_notes?.trim() || null,
    reviewed_by,
    reviewed_at: new Date().toISOString(),
    completed_at: status === 'completed' ? new Date().toISOString() : null
  };

  const { data, error } = await sb
    .from('maintenance_recommendations')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}
