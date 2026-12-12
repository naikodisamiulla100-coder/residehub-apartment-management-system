// ============================================================================
// ResideHub — Residents Directory & Management View (Administrator)
// ============================================================================

import {
    listResidents,
    listApartments,
    createResident,
    updateResident,
    deleteResident,
    isDemoModeActive
} from '../dataService.js';
import { escapeHtml, formatDate, getInitials, getStatusBadgeClass } from '../utils.js';
import { openModal, closeModal, confirmAction, showToast } from '../ui.js';

export async function renderResidentsView(container, ctx) {
    if (ctx.profile.role !== 'admin') {
        container.innerHTML = `<div class="card"><div class="card-body">Administrator access required.</div></div>`;
        return;
    }

    const [residents, apartments] = await Promise.all([listResidents(), listApartments()]);

    let searchTerm = '';
    let statusFilter = 'all';

    ctx.setTopbarAction('+ Add Resident', () =>
        openResidentModal(null, apartments, () => renderResidentsView(container, ctx))
    );

    container.innerHTML = `
        <div class="toolbar">
            <div class="toolbar-filters">
                <input type="text" id="res-search" class="search-input" placeholder="Search name, email, or unit..." />
                <select id="res-status-filter" class="filter-select">
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                </select>
            </div>
        </div>

        <div class="card">
            <div class="table-wrap" id="residents-table-wrap"></div>
        </div>
    `;

    const tableWrap = container.querySelector('#residents-table-wrap');

    const renderTable = () => {
        const filtered = residents.filter((r) => {
            const unitText = r.apartment?.unit_number || '';
            const matchText =
                r.full_name.toLowerCase().includes(searchTerm) ||
                r.email.toLowerCase().includes(searchTerm) ||
                unitText.toLowerCase().includes(searchTerm);
            const matchStatus = statusFilter === 'all' || r.status === statusFilter;
            return matchText && matchStatus;
        });

        if (filtered.length === 0) {
            tableWrap.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">👥</div>
                    <h3>No resident records found</h3>
                    <p>Add a new resident or adjust your search query.</p>
                </div>
            `;
            return;
        }

        tableWrap.innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Resident</th>
                        <th>Apartment</th>
                        <th>Contact</th>
                        <th>Move-In Date</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${filtered.map((r) => `
                        <tr>
                            <td>
                                <div style="display:flex; align-items:center; gap:10px;">
                                    <div class="user-avatar" style="width:32px; height:32px; font-size:0.75rem;">${escapeHtml(getInitials(r.full_name))}</div>
                                    <div>
                                        <strong>${escapeHtml(r.full_name)}</strong>
                                        <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(r.email)}</div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                ${r.apartment ? `<strong>${escapeHtml(r.apartment.unit_number)}</strong> <span style="color:var(--text-muted); font-size:0.82rem;">(${escapeHtml(r.apartment.block)})</span>` : '<span style="color:var(--text-muted);">Unassigned</span>'}
                            </td>
                            <td>
                                <div>${escapeHtml(r.phone || '—')}</div>
                                <div style="font-size:0.76rem; color:var(--text-muted);">Emergency: ${escapeHtml(r.emergency_contact || '—')}</div>
                            </td>
                            <td>${formatDate(r.move_in_date)}</td>
                            <td><span class="badge ${getStatusBadgeClass(r.status)}">${escapeHtml(r.status)}</span></td>
                            <td>
                                <div class="table-actions">
                                    <button type="button" class="btn btn-secondary btn-sm" data-edit-res="${r.id}">Edit</button>
                                    <button type="button" class="btn btn-danger btn-sm" data-del-res="${r.id}">Remove</button>
                                </div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        tableWrap.querySelectorAll('[data-edit-res]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const res = residents.find((x) => x.id === btn.dataset.editRes);
                openResidentModal(res, apartments, () => renderResidentsView(container, ctx));
            });
        });

        tableWrap.querySelectorAll('[data-del-res]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const res = residents.find((x) => x.id === btn.dataset.delRes);
                const ok = await confirmAction({
                    title: 'Remove Resident Record',
                    message: `Remove ${res.full_name} (${res.email})? Their maintenance tickets and facility bookings will also be removed.`,
                    confirmLabel: 'Remove Resident',
                    danger: true
                });
                if (!ok) return;
                try {
                    await deleteResident(res.id);
                    showToast(`${res.full_name} removed.`, 'success');
                    renderResidentsView(container, ctx);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });
    };

    container.querySelector('#res-search').addEventListener('input', (e) => {
        searchTerm = e.target.value.trim().toLowerCase();
        renderTable();
    });
    container.querySelector('#res-status-filter').addEventListener('change', (e) => {
        statusFilter = e.target.value;
        renderTable();
    });

    renderTable();
}

function openResidentModal(existing, apartments, onSaved) {
    const isEdit = Boolean(existing);
    const liveMode = !isDemoModeActive();

    openModal({
        title: isEdit ? `Update Resident: ${existing.full_name}` : 'Add New Resident',
        html: `
            <form id="res-form">
                <div class="form-row">
                    <div class="form-group">
                        <label for="res-name">Full Name</label>
                        <input type="text" id="res-name" required value="${escapeHtml(existing?.full_name || '')}" placeholder="e.g., Rohan Verma" />
                    </div>
                    <div class="form-group">
                        <label for="res-email">Email Address</label>
                        <input type="email" id="res-email" required ${isEdit ? 'readonly' : ''} value="${escapeHtml(existing?.email || '')}" placeholder="rohan@example.com" />
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="res-phone">Phone Number</label>
                        <input type="tel" id="res-phone" value="${escapeHtml(existing?.phone || '')}" placeholder="+1-555-0140" />
                    </div>
                    <div class="form-group">
                        <label for="res-apt">Assigned Apartment</label>
                        <select id="res-apt">
                            <option value="">— Unassigned —</option>
                            ${apartments.map((a) => `
                                <option value="${a.id}" ${existing?.apartment_id === a.id ? 'selected' : ''}>
                                    ${escapeHtml(a.unit_number)} (${escapeHtml(a.block)} • ${escapeHtml(a.status)})
                                </option>
                            `).join('')}
                        </select>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="res-movein">Move-In Date</label>
                        <input type="date" id="res-movein" value="${escapeHtml(existing?.move_in_date || '')}" />
                    </div>
                    <div class="form-group">
                        <label for="res-status">Account Status</label>
                        <select id="res-status">
                            <option value="active" ${existing?.status !== 'inactive' ? 'selected' : ''}>Active</option>
                            <option value="inactive" ${existing?.status === 'inactive' ? 'selected' : ''}>Inactive</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label for="res-emergency">Emergency Contact</label>
                    <input type="text" id="res-emergency" value="${escapeHtml(existing?.emergency_contact || '')}" placeholder="Name &amp; phone number" />
                </div>
                ${!isEdit && liveMode ? `
                    <div class="form-group">
                        <label for="res-temp-pw">Initial Login Password (optional)</label>
                        <input type="password" id="res-temp-pw" minlength="6" placeholder="Leave blank if resident will sign up themselves" />
                    </div>
                ` : ''}
                <div id="res-form-error" class="form-alert hidden"></div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="res-cancel-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Resident'}</button>
                </div>
            </form>
        `,
        onMount(body) {
            body.querySelector('#res-cancel-btn').addEventListener('click', closeModal);
            body.querySelector('#res-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const errBox = body.querySelector('#res-form-error');
                errBox.classList.add('hidden');

                const payload = {
                    full_name: body.querySelector('#res-name').value.trim(),
                    email: body.querySelector('#res-email').value.trim(),
                    phone: body.querySelector('#res-phone').value.trim(),
                    apartment_id: body.querySelector('#res-apt').value || null,
                    move_in_date: body.querySelector('#res-movein').value || null,
                    status: body.querySelector('#res-status').value,
                    emergency_contact: body.querySelector('#res-emergency').value.trim(),
                    initial_password: body.querySelector('#res-temp-pw')?.value || ''
                };

                try {
                    if (isEdit) {
                        await updateResident(existing.id, {
                            full_name: payload.full_name,
                            phone: payload.phone,
                            apartment_id: payload.apartment_id,
                            move_in_date: payload.move_in_date,
                            status: payload.status,
                            emergency_contact: payload.emergency_contact
                        });
                        showToast('Resident record updated.', 'success');
                    } else {
                        await createResident(payload);
                        showToast('Resident added successfully.', 'success');
                    }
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
