// ============================================================================
// ResideHub — Maintenance Requests View (Admin & Resident)
// ============================================================================

import {
    listMaintenanceRequests,
    createMaintenanceRequest,
    updateMaintenanceRequest,
    deleteMaintenanceRequest
} from '../dataService.js';
import {
    escapeHtml,
    formatDate,
    formatLabel,
    validateMaintenanceInput,
    getStatusBadgeClass
} from '../utils.js';
import { openModal, closeModal, confirmAction, showToast } from '../ui.js';

export async function renderMaintenanceView(container, ctx) {
    const isAdmin = ctx.profile.role === 'admin';
    const requests = await listMaintenanceRequests(ctx.profile);

    let searchTerm = '';
    let statusFilter = 'all';
    let priorityFilter = 'all';

    if (!isAdmin) {
        ctx.setTopbarAction('+ New Request', () =>
            openSubmitRequestModal(ctx.profile, () => renderMaintenanceView(container, ctx))
        );
    } else {
        ctx.clearTopbarAction();
    }

    container.innerHTML = `
        <div class="toolbar">
            <div class="toolbar-filters">
                <input type="text" id="maint-search" class="search-input" placeholder="Search title, category, or unit..." />
                <select id="maint-status-filter" class="filter-select">
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="rejected">Rejected</option>
                </select>
                <select id="maint-priority-filter" class="filter-select">
                    <option value="all">All Priorities</option>
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                </select>
            </div>
        </div>

        <div class="card">
            <div class="table-wrap" id="maint-table-wrap"></div>
        </div>
    `;

    const tableWrap = container.querySelector('#maint-table-wrap');

    const renderTable = () => {
        const filtered = requests.filter((r) => {
            const hay = `${r.title} ${r.category} ${r.description} ${r.apartment?.unit_number || ''} ${r.resident?.full_name || ''}`.toLowerCase();
            const matchText = hay.includes(searchTerm);
            const matchStatus = statusFilter === 'all' || r.status === statusFilter;
            const matchPriority = priorityFilter === 'all' || r.priority === priorityFilter;
            return matchText && matchStatus && matchPriority;
        });

        if (filtered.length === 0) {
            tableWrap.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">🛠️</div>
                    <h3>No maintenance requests</h3>
                    <p>${isAdmin ? 'No tickets match your current filters.' : 'Click "+ New Request" to report an issue in your apartment.'}</p>
                </div>
            `;
            return;
        }

        tableWrap.innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Issue &amp; Description</th>
                        ${isAdmin ? '<th>Resident / Unit</th>' : ''}
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Admin Notes</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${filtered.map((r) => `
                        <tr>
                            <td style="max-width: 320px;">
                                <strong>${escapeHtml(r.title)}</strong>
                                <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">
                                    ${escapeHtml(formatLabel(r.category))} • ${formatDate(r.created_at)}
                                </div>
                                <div style="font-size: 0.84rem; color: var(--text-secondary); margin-top: 4px;">
                                    ${escapeHtml(r.description)}
                                </div>
                            </td>
                            ${isAdmin ? `
                                <td>
                                    <strong>${escapeHtml(r.resident?.full_name || 'Resident')}</strong>
                                    <div style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(r.apartment?.unit_number || 'Unassigned')}</div>
                                </td>
                            ` : ''}
                            <td><span class="badge ${getStatusBadgeClass(r.priority)}">${escapeHtml(r.priority)}</span></td>
                            <td><span class="badge ${getStatusBadgeClass(r.status)}">${escapeHtml(formatLabel(r.status))}</span></td>
                            <td style="max-width: 240px; font-size: 0.85rem; color: var(--text-secondary);">
                                ${escapeHtml(r.admin_notes || '—')}
                            </td>
                            <td>
                                <div class="table-actions">
                                    ${isAdmin ? `
                                        <button type="button" class="btn btn-secondary btn-sm" data-manage-req="${r.id}">Update</button>
                                        <button type="button" class="btn btn-danger btn-sm" data-del-req="${r.id}">Delete</button>
                                    ` : (r.status === 'pending' ? `
                                        <button type="button" class="btn btn-danger btn-sm" data-del-req="${r.id}">Withdraw</button>
                                    ` : `<span style="font-size:0.8rem; color:var(--text-muted);">Locked</span>`)}
                                </div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        tableWrap.querySelectorAll('[data-manage-req]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const req = requests.find((x) => x.id === btn.dataset.manageReq);
                openManageRequestModal(req, () => renderMaintenanceView(container, ctx));
            });
        });

        tableWrap.querySelectorAll('[data-del-req]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const req = requests.find((x) => x.id === btn.dataset.delReq);
                const ok = await confirmAction({
                    title: isAdmin ? 'Delete Maintenance Request' : 'Withdraw Maintenance Request',
                    message: `Are you sure you want to remove "${req.title}"?`,
                    confirmLabel: isAdmin ? 'Delete' : 'Withdraw',
                    danger: true
                });
                if (!ok) return;
                try {
                    await deleteMaintenanceRequest(req.id);
                    showToast('Maintenance request removed.', 'success');
                    renderMaintenanceView(container, ctx);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });
    };

    container.querySelector('#maint-search').addEventListener('input', (e) => {
        searchTerm = e.target.value.trim().toLowerCase();
        renderTable();
    });
    container.querySelector('#maint-status-filter').addEventListener('change', (e) => {
        statusFilter = e.target.value;
        renderTable();
    });
    container.querySelector('#maint-priority-filter').addEventListener('change', (e) => {
        priorityFilter = e.target.value;
        renderTable();
    });

    renderTable();
}

function openSubmitRequestModal(profile, onSaved) {
    openModal({
        title: 'Submit Maintenance Request',
        html: `
            <form id="req-submit-form">
                <div class="form-group">
                    <label for="req-title">Issue Title</label>
                    <input type="text" id="req-title" required placeholder="e.g., Bathroom pipe leaking" />
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="req-category">Category</label>
                        <select id="req-category">
                            <option value="plumbing">Plumbing</option>
                            <option value="electrical">Electrical</option>
                            <option value="hvac">HVAC / Cooling</option>
                            <option value="appliance">Appliance</option>
                            <option value="structural">Structural</option>
                            <option value="cleaning">Cleaning</option>
                            <option value="other">Other</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="req-priority">Priority</label>
                        <select id="req-priority">
                            <option value="low">Low</option>
                            <option value="medium" selected>Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label for="req-desc">Detailed Description</label>
                    <textarea id="req-desc" required placeholder="Describe the issue, exact location in your unit, and preferred visit time..."></textarea>
                </div>
                <div id="req-form-error" class="form-alert hidden"></div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="req-cancel-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary">Submit Request</button>
                </div>
            </form>
        `,
        onMount(body) {
            body.querySelector('#req-cancel-btn').addEventListener('click', closeModal);
            body.querySelector('#req-submit-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const errBox = body.querySelector('#req-form-error');
                errBox.classList.add('hidden');

                const payload = {
                    resident_id: profile.id,
                    apartment_id: profile.apartment_id || null,
                    title: body.querySelector('#req-title').value.trim(),
                    category: body.querySelector('#req-category').value,
                    priority: body.querySelector('#req-priority').value,
                    description: body.querySelector('#req-desc').value.trim()
                };

                const check = validateMaintenanceInput(payload);
                if (!check.valid) {
                    errBox.textContent = check.error;
                    errBox.classList.remove('hidden');
                    return;
                }

                try {
                    await createMaintenanceRequest(payload);
                    showToast('Maintenance request submitted!', 'success');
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

function openManageRequestModal(req, onSaved) {
    openModal({
        title: `Manage Request`,
        html: `
            <div style="margin-bottom: 14px; padding: 12px; border-radius: var(--radius-sm); background: var(--bg-surface-alt);">
                <strong>${escapeHtml(req.title)}</strong>
                <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 4px;">${escapeHtml(req.description)}</p>
            </div>
            <form id="req-manage-form">
                <div class="form-group">
                    <label for="req-status">Status</label>
                    <select id="req-status">
                        <option value="pending" ${req.status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="in_progress" ${req.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
                        <option value="resolved" ${req.status === 'resolved' ? 'selected' : ''}>Resolved</option>
                        <option value="rejected" ${req.status === 'rejected' ? 'selected' : ''}>Rejected</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="req-notes">Administrator Resolution Notes</label>
                    <textarea id="req-notes" placeholder="Add technician schedule, parts ordered, or resolution summary...">${escapeHtml(req.admin_notes || '')}</textarea>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="req-manage-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">Update Ticket</button>
                </div>
            </form>
        `,
        onMount(body) {
            body.querySelector('#req-manage-cancel').addEventListener('click', closeModal);
            body.querySelector('#req-manage-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                try {
                    await updateMaintenanceRequest(req.id, {
                        status: body.querySelector('#req-status').value,
                        admin_notes: body.querySelector('#req-notes').value.trim()
                    });
                    showToast('Maintenance status updated.', 'success');
                    closeModal();
                    onSaved();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        }
    });
}
