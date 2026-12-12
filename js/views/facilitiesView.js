// ============================================================================
// ResideHub — Facilities & Bookings View (Admin & Resident)
// ============================================================================

import {
    listFacilities,
    createFacility,
    updateFacility,
    deleteFacility,
    listFacilityBookings,
    getBookedSlots,
    createFacilityBooking,
    updateFacilityBooking,
    deleteFacilityBooking
} from '../dataService.js';
import {
    escapeHtml,
    formatDate,
    formatTime,
    formatCurrency,
    getStatusBadgeClass
} from '../utils.js';
import { openModal, closeModal, confirmAction, showToast } from '../ui.js';

export async function renderFacilitiesView(container, ctx, activeTab = 'directory') {
    const isAdmin = ctx.profile.role === 'admin';
    const [facilities, bookings] = await Promise.all([
        listFacilities(),
        listFacilityBookings(ctx.profile)
    ]);

    let currentTab = activeTab;
    let bookingStatusFilter = 'all';

    if (isAdmin) {
        ctx.setTopbarAction('+ Add Facility', () =>
            openFacilityModal(null, () => renderFacilitiesView(container, ctx, 'directory'))
        );
    } else {
        ctx.clearTopbarAction();
    }

    container.innerHTML = `
        <div class="subtabs" role="tablist">
            <button type="button" class="subtab-btn ${currentTab === 'directory' ? 'active' : ''}" data-tab="directory">
                🏛️ Amenities Directory (${facilities.length})
            </button>
            <button type="button" class="subtab-btn ${currentTab === 'bookings' ? 'active' : ''}" data-tab="bookings">
                📅 ${isAdmin ? 'All Facility Bookings' : 'My Bookings'} (${bookings.length})
            </button>
        </div>

        <div id="facilities-tab-content"></div>
    `;

    const tabContent = container.querySelector('#facilities-tab-content');

    const renderTab = () => {
        container.querySelectorAll('.subtab-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.tab === currentTab);
        });

        if (currentTab === 'directory') {
            renderDirectoryTab();
        } else {
            renderBookingsTab();
        }
    };

    const renderDirectoryTab = () => {
        if (facilities.length === 0) {
            tabContent.innerHTML = `
                <div class="card">
                    <div class="empty-state">
                        <div class="empty-state-icon">🏛️</div>
                        <h3>No facilities configured</h3>
                        <p>${isAdmin ? 'Add your first shared amenity using "+ Add Facility".' : 'No community amenities are listed yet.'}</p>
                    </div>
                </div>
            `;
            return;
        }

        tabContent.innerHTML = `
            <div class="cards-grid">
                ${facilities.map((f) => `
                    <article class="notice-card">
                        <div class="notice-meta">
                            <span class="badge ${getStatusBadgeClass(f.status)}">${escapeHtml(f.status)}</span>
                            <span class="badge badge-neutral">${f.booking_fee > 0 ? formatCurrency(f.booking_fee) : 'Free'}</span>
                        </div>
                        <h3>${escapeHtml(f.name)}</h3>
                        <p class="notice-body">${escapeHtml(f.description)}</p>
                        <div style="font-size: 0.84rem; color: var(--text-secondary); display: grid; gap: 4px; margin-top: 4px;">
                            <div>📍 <strong>Location:</strong> ${escapeHtml(f.location)}</div>
                            <div>⏰ <strong>Hours:</strong> ${formatTime(f.open_time)} – ${formatTime(f.close_time)}</div>
                            <div>👥 <strong>Max Capacity:</strong> ${f.capacity} guests</div>
                        </div>
                        <div class="notice-footer">
                            ${isAdmin ? `
                                <div class="table-actions">
                                    <button type="button" class="btn btn-secondary btn-sm" data-edit-fac="${f.id}">Edit</button>
                                    <button type="button" class="btn btn-danger btn-sm" data-del-fac="${f.id}">Delete</button>
                                </div>
                            ` : `
                                <button type="button" class="btn btn-primary btn-sm" data-book-fac="${f.id}" ${f.status !== 'available' ? 'disabled' : ''}>
                                    ${f.status === 'available' ? 'Reserve Slot' : 'Unavailable'}
                                </button>
                            `}
                        </div>
                    </article>
                `).join('')}
            </div>
        `;

        if (isAdmin) {
            tabContent.querySelectorAll('[data-edit-fac]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const fac = facilities.find((x) => x.id === btn.dataset.editFac);
                    openFacilityModal(fac, () => renderFacilitiesView(container, ctx, 'directory'));
                });
            });
            tabContent.querySelectorAll('[data-del-fac]').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const fac = facilities.find((x) => x.id === btn.dataset.delFac);
                    const ok = await confirmAction({
                        title: 'Delete Facility',
                        message: `Remove "${fac.name}" and all its associated bookings?`,
                        confirmLabel: 'Delete Facility',
                        danger: true
                    });
                    if (!ok) return;
                    try {
                        await deleteFacility(fac.id);
                        showToast('Facility removed.', 'success');
                        renderFacilitiesView(container, ctx, 'directory');
                    } catch (err) {
                        showToast(err.message, 'error');
                    }
                });
            });
        } else {
            tabContent.querySelectorAll('[data-book-fac]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const fac = facilities.find((x) => x.id === btn.dataset.bookFac);
                    openBookFacilityModal(fac, ctx.profile, () =>
                        renderFacilitiesView(container, ctx, 'bookings')
                    );
                });
            });
        }
    };

    const renderBookingsTab = () => {
        const filtered = bookings.filter(
            (b) => bookingStatusFilter === 'all' || b.status === bookingStatusFilter
        );

        tabContent.innerHTML = `
            <div class="toolbar">
                <div class="toolbar-filters">
                    <select id="booking-status-filter" class="filter-select">
                        <option value="all" ${bookingStatusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
                        <option value="confirmed" ${bookingStatusFilter === 'confirmed' ? 'selected' : ''}>Confirmed</option>
                        <option value="pending" ${bookingStatusFilter === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="completed" ${bookingStatusFilter === 'completed' ? 'selected' : ''}>Completed</option>
                        <option value="cancelled" ${bookingStatusFilter === 'cancelled' ? 'selected' : ''}>Cancelled</option>
                    </select>
                </div>
            </div>

            <div class="card">
                <div class="table-wrap">
                    ${filtered.length === 0 ? `
                        <div class="empty-state">
                            <div class="empty-state-icon">📅</div>
                            <h3>No bookings found</h3>
                            <p>${isAdmin ? 'No resident bookings match this filter.' : 'Browse the Amenities Directory to reserve a facility.'}</p>
                        </div>
                    ` : `
                        <table>
                            <thead>
                                <tr>
                                    <th>Facility</th>
                                    ${isAdmin ? '<th>Resident</th>' : ''}
                                    <th>Date &amp; Time</th>
                                    <th>Purpose &amp; Guests</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered.map((b) => `
                                    <tr>
                                        <td>
                                            <strong>${escapeHtml(b.facility?.name || 'Facility')}</strong>
                                            <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(b.facility?.location || '')}</div>
                                        </td>
                                        ${isAdmin ? `
                                            <td>
                                                <strong>${escapeHtml(b.resident?.full_name || 'Resident')}</strong>
                                                <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(b.resident?.email || '')}</div>
                                            </td>
                                        ` : ''}
                                        <td>
                                            <strong>${formatDate(b.booking_date)}</strong>
                                            <div style="font-size:0.82rem; color:var(--text-secondary);">${formatTime(b.start_time)} – ${formatTime(b.end_time)}</div>
                                        </td>
                                        <td>
                                            <div>${escapeHtml(b.purpose)}</div>
                                            <div style="font-size:0.78rem; color:var(--text-muted);">${b.guests_count} guest(s)</div>
                                        </td>
                                        <td><span class="badge ${getStatusBadgeClass(b.status)}">${escapeHtml(b.status)}</span></td>
                                        <td>
                                            <div class="table-actions">
                                                ${isAdmin ? `
                                                    ${b.status !== 'completed' && b.status !== 'cancelled' ? `
                                                        <button type="button" class="btn btn-secondary btn-sm" data-complete-bk="${b.id}">Complete</button>
                                                        <button type="button" class="btn btn-danger btn-sm" data-cancel-bk="${b.id}">Cancel</button>
                                                    ` : ''}
                                                    <button type="button" class="btn btn-ghost btn-sm" data-del-bk="${b.id}">Delete</button>
                                                ` : (['confirmed', 'pending'].includes(b.status) ? `
                                                    <button type="button" class="btn btn-danger btn-sm" data-cancel-bk="${b.id}">Cancel</button>
                                                ` : '—')}
                                            </div>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>
        `;

        tabContent.querySelector('#booking-status-filter').addEventListener('change', (e) => {
            bookingStatusFilter = e.target.value;
            renderBookingsTab();
        });

        tabContent.querySelectorAll('[data-cancel-bk]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const ok = await confirmAction({
                    title: 'Cancel Booking',
                    message: 'Are you sure you want to cancel this facility reservation?',
                    confirmLabel: 'Cancel Reservation',
                    danger: true
                });
                if (!ok) return;
                try {
                    await updateFacilityBooking(btn.dataset.cancelBk, { status: 'cancelled' });
                    showToast('Reservation cancelled.', 'success');
                    renderFacilitiesView(container, ctx, 'bookings');
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        tabContent.querySelectorAll('[data-complete-bk]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                try {
                    await updateFacilityBooking(btn.dataset.completeBk, { status: 'completed' });
                    showToast('Booking marked as completed.', 'success');
                    renderFacilitiesView(container, ctx, 'bookings');
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        tabContent.querySelectorAll('[data-del-bk]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                try {
                    await deleteFacilityBooking(btn.dataset.delBk);
                    showToast('Booking record deleted.', 'success');
                    renderFacilitiesView(container, ctx, 'bookings');
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });
    };

    container.querySelectorAll('.subtab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            currentTab = btn.dataset.tab;
            renderTab();
        });
    });

    renderTab();
}

function openFacilityModal(existing, onSaved) {
    const isEdit = Boolean(existing);
    openModal({
        title: isEdit ? `Edit Facility: ${existing.name}` : 'Add New Facility',
        html: `
            <form id="fac-form">
                <div class="form-group">
                    <label for="fac-name">Facility Name</label>
                    <input type="text" id="fac-name" required value="${escapeHtml(existing?.name || '')}" placeholder="e.g., Tennis Court" />
                </div>
                <div class="form-group">
                    <label for="fac-location">Location</label>
                    <input type="text" id="fac-location" required value="${escapeHtml(existing?.location || '')}" placeholder="e.g., Courtyard East" />
                </div>
                <div class="form-group">
                    <label for="fac-desc">Description</label>
                    <textarea id="fac-desc" required placeholder="Amenities, rules, and highlights...">${escapeHtml(existing?.description || '')}</textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="fac-open">Opens At</label>
                        <input type="time" id="fac-open" required value="${escapeHtml((existing?.open_time || '06:00').slice(0, 5))}" />
                    </div>
                    <div class="form-group">
                        <label for="fac-close">Closes At</label>
                        <input type="time" id="fac-close" required value="${escapeHtml((existing?.close_time || '22:00').slice(0, 5))}" />
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="fac-cap">Max Capacity</label>
                        <input type="number" id="fac-cap" min="1" required value="${existing?.capacity ?? 20}" />
                    </div>
                    <div class="form-group">
                        <label for="fac-fee">Booking Fee ($)</label>
                        <input type="number" id="fac-fee" min="0" step="0.01" required value="${existing?.booking_fee ?? 0}" />
                    </div>
                </div>
                <div class="form-group">
                    <label for="fac-status">Availability Status</label>
                    <select id="fac-status">
                        <option value="available" ${existing?.status === 'available' ? 'selected' : ''}>Available</option>
                        <option value="maintenance" ${existing?.status === 'maintenance' ? 'selected' : ''}>Under Maintenance</option>
                        <option value="closed" ${existing?.status === 'closed' ? 'selected' : ''}>Closed</option>
                    </select>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="fac-cancel-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Facility'}</button>
                </div>
            </form>
        `,
        onMount(body) {
            body.querySelector('#fac-cancel-btn').addEventListener('click', closeModal);
            body.querySelector('#fac-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const payload = {
                    name: body.querySelector('#fac-name').value.trim(),
                    location: body.querySelector('#fac-location').value.trim(),
                    description: body.querySelector('#fac-desc').value.trim(),
                    open_time: body.querySelector('#fac-open').value,
                    close_time: body.querySelector('#fac-close').value,
                    capacity: Number(body.querySelector('#fac-cap').value),
                    booking_fee: Number(body.querySelector('#fac-fee').value),
                    status: body.querySelector('#fac-status').value
                };
                try {
                    if (isEdit) {
                        await updateFacility(existing.id, payload);
                        showToast('Facility updated.', 'success');
                    } else {
                        await createFacility(payload);
                        showToast('Facility added.', 'success');
                    }
                    closeModal();
                    onSaved();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        }
    });
}

function openBookFacilityModal(facility, profile, onSaved) {
    const todayStr = new Date().toISOString().slice(0, 10);

    openModal({
        title: `Reserve ${facility.name}`,
        html: `
            <div style="margin-bottom: 14px; padding: 12px; border-radius: var(--radius-sm); background: var(--bg-surface-alt); font-size: 0.85rem;">
                <div><strong>Hours:</strong> ${formatTime(facility.open_time)} – ${formatTime(facility.close_time)} • <strong>Capacity:</strong> ${facility.capacity} • <strong>Fee:</strong> ${facility.booking_fee > 0 ? formatCurrency(facility.booking_fee) : 'Free'}</div>
            </div>
            <form id="book-form">
                <div class="form-row">
                    <div class="form-group">
                        <label for="bk-date">Booking Date</label>
                        <input type="date" id="bk-date" required min="${todayStr}" value="${todayStr}" />
                    </div>
                    <div class="form-group">
                        <label for="bk-guests">Guests Count</label>
                        <input type="number" id="bk-guests" min="1" max="${facility.capacity}" required value="2" />
                    </div>
                </div>

                <div style="margin-bottom: 12px;">
                    <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-muted);">Already Reserved Slots on Selected Date:</span>
                    <div id="bk-booked-slots" class="slot-list">
                        <span style="font-size: 0.8rem; color: var(--text-muted);">Checking availability…</span>
                    </div>
                </div>

                <div class="form-row">
                    <div class="form-group">
                        <label for="bk-start">Start Time</label>
                        <input type="time" id="bk-start" required value="18:00" />
                    </div>
                    <div class="form-group">
                        <label for="bk-end">End Time</label>
                        <input type="time" id="bk-end" required value="19:30" />
                    </div>
                </div>
                <div class="form-group">
                    <label for="bk-purpose">Event / Purpose</label>
                    <input type="text" id="bk-purpose" required placeholder="e.g., Study session or birthday gathering" />
                </div>
                <div id="bk-form-error" class="form-alert hidden"></div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="bk-cancel-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary">Confirm Reservation</button>
                </div>
            </form>
        `,
        onMount(body) {
            const dateInput = body.querySelector('#bk-date');
            const slotsBox = body.querySelector('#bk-booked-slots');

            const refreshSlots = async () => {
                try {
                    const slots = await getBookedSlots(facility.id, dateInput.value);
                    if (slots.length === 0) {
                        slotsBox.innerHTML = `<span style="font-size: 0.82rem; color: var(--success); font-weight:600;">✓ All operating hours available</span>`;
                    } else {
                        slotsBox.innerHTML = slots
                            .map((s) => `<span class="slot-chip">${formatTime(s.start_time)} – ${formatTime(s.end_time)}</span>`)
                            .join('');
                    }
                } catch {
                    slotsBox.innerHTML = `<span style="font-size: 0.8rem; color: var(--text-muted);">Availability checked upon submit</span>`;
                }
            };

            dateInput.addEventListener('change', refreshSlots);
            refreshSlots();

            body.querySelector('#bk-cancel-btn').addEventListener('click', closeModal);
            body.querySelector('#book-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const errBox = body.querySelector('#bk-form-error');
                errBox.classList.add('hidden');

                try {
                    await createFacilityBooking({
                        facility_id: facility.id,
                        resident_id: profile.id,
                        booking_date: dateInput.value,
                        start_time: body.querySelector('#bk-start').value,
                        end_time: body.querySelector('#bk-end').value,
                        guests_count: Number(body.querySelector('#bk-guests').value),
                        purpose: body.querySelector('#bk-purpose').value.trim()
                    });
                    showToast(`Reserved ${facility.name}!`, 'success');
                    closeModal();
                    onSaved();
                } catch (err) {
                    errBox.textContent = err.message;
                    errBox.classList.remove('hidden');
                }
            });
        }
    });
}
