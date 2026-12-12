// ============================================================================
// ResideHub — Apartments & Units View
// ============================================================================

import {
    listApartments,
    createApartment,
    updateApartment,
    deleteApartment
} from '../dataService.js';
import {
    escapeHtml,
    formatCurrency,
    validateApartmentInput,
    getStatusBadgeClass
} from '../utils.js';
import { openModal, closeModal, confirmAction, showToast } from '../ui.js';

export async function renderApartmentsView(container, ctx) {
    const isAdmin = ctx.profile.role === 'admin';
    const apartments = await listApartments();

    let searchTerm = '';
    let statusFilter = 'all';

    if (isAdmin) {
        ctx.setTopbarAction('+ Add Apartment', () => openApartmentFormModal(null, () => renderApartmentsView(container, ctx)));
    } else {
        ctx.clearTopbarAction();
    }

    const total = apartments.length;
    const occupied = apartments.filter((a) => a.status === 'occupied').length;
    const vacant = apartments.filter((a) => a.status === 'vacant').length;
    const maint = apartments.filter((a) => a.status === 'maintenance').length;

    container.innerHTML = `
        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-top"><span>Total Units</span><div class="kpi-icon">🏢</div></div>
                <div class="kpi-value">${total}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top"><span>Occupied</span><div class="kpi-icon">✅</div></div>
                <div class="kpi-value">${occupied}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top"><span>Vacant</span><div class="kpi-icon">🔑</div></div>
                <div class="kpi-value">${vacant}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top"><span>Under Maintenance</span><div class="kpi-icon">🚧</div></div>
                <div class="kpi-value">${maint}</div>
            </div>
        </div>

        <div class="toolbar">
            <div class="toolbar-filters">
                <input type="text" id="apt-search" class="search-input" placeholder="Search unit or block..." />
                <select id="apt-status-filter" class="filter-select">
                    <option value="all">All Statuses</option>
                    <option value="occupied">Occupied</option>
                    <option value="vacant">Vacant</option>
                    <option value="maintenance">Maintenance</option>
                </select>
            </div>
        </div>

        <div class="card">
            <div class="table-wrap" id="apartments-table-wrap"></div>
        </div>
    `;

    const tableWrap = container.querySelector('#apartments-table-wrap');

    const renderTable = () => {
        const filtered = apartments.filter((a) => {
            const matchText =
                a.unit_number.toLowerCase().includes(searchTerm) ||
                a.block.toLowerCase().includes(searchTerm);
            const matchStatus = statusFilter === 'all' || a.status === statusFilter;
            return matchText && matchStatus;
        });

        if (filtered.length === 0) {
            tableWrap.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">🏢</div>
                    <h3>No apartments found</h3>
                    <p>Adjust your search filters or add a new apartment unit.</p>
                </div>
            `;
            return;
        }

        tableWrap.innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Unit</th>
                        <th>Block &amp; Floor</th>
                        <th>Configuration</th>
                        <th>Monthly Dues</th>
                        <th>Status</th>
                        ${isAdmin ? '<th>Actions</th>' : ''}
                    </tr>
                </thead>
                <tbody>
                    ${filtered.map((a) => `
                        <tr>
                            <td>
                                <strong>${escapeHtml(a.unit_number)}</strong>
                                ${ctx.profile.apartment_id === a.id ? '<span class="badge badge-primary" style="margin-left:6px;">My Unit</span>' : ''}
                            </td>
                            <td>${escapeHtml(a.block)} • Floor ${a.floor}</td>
                            <td>${a.bedrooms} Bed • ${a.area_sqft} sq.ft</td>
                            <td>${formatCurrency(a.monthly_dues)}</td>
                            <td><span class="badge ${getStatusBadgeClass(a.status)}">${escapeHtml(a.status)}</span></td>
                            ${isAdmin ? `
                                <td>
                                    <div class="table-actions">
                                        <button type="button" class="btn btn-secondary btn-sm" data-edit-apt="${a.id}">Edit</button>
                                        <button type="button" class="btn btn-danger btn-sm" data-del-apt="${a.id}">Delete</button>
                                    </div>
                                </td>
                            ` : ''}
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        if (isAdmin) {
            tableWrap.querySelectorAll('[data-edit-apt]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const apt = apartments.find((x) => x.id === btn.dataset.editApt);
                    openApartmentFormModal(apt, () => renderApartmentsView(container, ctx));
                });
            });
            tableWrap.querySelectorAll('[data-del-apt]').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const apt = apartments.find((x) => x.id === btn.dataset.delApt);
                    const ok = await confirmAction({
                        title: 'Delete Apartment Unit',
                        message: `Are you sure you want to remove unit ${apt.unit_number}? Assigned residents will become unassigned.`,
                        confirmLabel: 'Delete Unit',
                        danger: true
                    });
                    if (!ok) return;
                    try {
                        await deleteApartment(apt.id);
                        showToast(`Unit ${apt.unit_number} deleted.`, 'success');
                        renderApartmentsView(container, ctx);
                    } catch (err) {
                        showToast(err.message, 'error');
                    }
                });
            });
        }
    };

    container.querySelector('#apt-search').addEventListener('input', (e) => {
        searchTerm = e.target.value.trim().toLowerCase();
        renderTable();
    });
    container.querySelector('#apt-status-filter').addEventListener('change', (e) => {
        statusFilter = e.target.value;
        renderTable();
    });

    renderTable();
}

function openApartmentFormModal(existing, onSaved) {
    const isEdit = Boolean(existing);
    openModal({
        title: isEdit ? `Edit Unit ${existing.unit_number}` : 'Add New Apartment Unit',
        html: `
            <form id="apt-form">
                <div class="form-row">
                    <div class="form-group">
                        <label for="apt-unit">Unit Number</label>
                        <input type="text" id="apt-unit" required value="${escapeHtml(existing?.unit_number || '')}" placeholder="e.g., A-301" />
                    </div>
                    <div class="form-group">
                        <label for="apt-block">Block / Wing</label>
                        <input type="text" id="apt-block" required value="${escapeHtml(existing?.block || 'Block A')}" placeholder="e.g., Block A" />
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="apt-floor">Floor</label>
                        <input type="number" id="apt-floor" min="0" required value="${existing?.floor ?? 1}" />
                    </div>
                    <div class="form-group">
                        <label for="apt-bedrooms">Bedrooms</label>
                        <input type="number" id="apt-bedrooms" min="1" required value="${existing?.bedrooms ?? 2}" />
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="apt-area">Area (sq.ft)</label>
                        <input type="number" id="apt-area" min="100" required value="${existing?.area_sqft ?? 1150}" />
                    </div>
                    <div class="form-group">
                        <label for="apt-dues">Monthly Dues ($)</label>
                        <input type="number" id="apt-dues" min="0" step="0.01" required value="${existing?.monthly_dues ?? 180}" />
                    </div>
                </div>
                <div class="form-group">
                    <label for="apt-status">Occupancy Status</label>
                    <select id="apt-status">
                        <option value="vacant" ${existing?.status === 'vacant' ? 'selected' : ''}>Vacant</option>
                        <option value="occupied" ${existing?.status === 'occupied' ? 'selected' : ''}>Occupied</option>
                        <option value="maintenance" ${existing?.status === 'maintenance' ? 'selected' : ''}>Under Maintenance</option>
                    </select>
                </div>
                <div id="apt-form-error" class="form-alert hidden"></div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="apt-cancel-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Apartment'}</button>
                </div>
            </form>
        `,
        onMount(body) {
            body.querySelector('#apt-cancel-btn').addEventListener('click', closeModal);
            body.querySelector('#apt-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const errBox = body.querySelector('#apt-form-error');
                errBox.classList.add('hidden');

                const payload = {
                    unit_number: body.querySelector('#apt-unit').value.trim(),
                    block: body.querySelector('#apt-block').value.trim(),
                    floor: Number(body.querySelector('#apt-floor').value),
                    bedrooms: Number(body.querySelector('#apt-bedrooms').value),
                    area_sqft: Number(body.querySelector('#apt-area').value),
                    monthly_dues: Number(body.querySelector('#apt-dues').value),
                    status: body.querySelector('#apt-status').value
                };

                const validation = validateApartmentInput(payload);
                if (!validation.valid) {
                    errBox.textContent = validation.error;
                    errBox.classList.remove('hidden');
                    return;
                }

                try {
                    if (isEdit) {
                        await updateApartment(existing.id, payload);
                        showToast(`Unit ${payload.unit_number} updated.`, 'success');
                    } else {
                        await createApartment(payload);
                        showToast(`Unit ${payload.unit_number} added.`, 'success');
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
