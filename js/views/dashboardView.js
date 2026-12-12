// ============================================================================
// ResideHub — Role-Adaptive Dashboard View
// ============================================================================

import {
    listApartments,
    listResidents,
    listMaintenanceRequests,
    listNotices,
    listFacilityBookings
} from '../dataService.js';
import {
    escapeHtml,
    formatDate,
    formatTime,
    formatCurrency,
    formatLabel,
    computeDashboardMetrics,
    getStatusBadgeClass
} from '../utils.js';

export async function renderDashboardView(container, ctx) {
    const isAdmin = ctx.profile.role === 'admin';

    const [apartments, requests, notices, bookings, residents] = await Promise.all([
        listApartments(),
        listMaintenanceRequests(ctx.profile),
        listNotices(),
        listFacilityBookings(ctx.profile),
        isAdmin ? listResidents() : Promise.resolve([])
    ]);

    if (isAdmin) {
        renderAdminDashboard(container, ctx, { apartments, residents, requests, notices, bookings });
    } else {
        renderResidentDashboard(container, ctx, { apartments, requests, notices, bookings });
    }
}

function renderAdminDashboard(container, ctx, data) {
    const m = computeDashboardMetrics(data);
    const totalReq = data.requests.length || 1;
    const pctPending = Math.round((m.pendingRequests / totalReq) * 100);
    const pctProgress = Math.round((m.inProgressRequests / totalReq) * 100);
    const pctResolved = Math.round((m.resolvedRequests / totalReq) * 100);
    const pctRejected = Math.max(0, 100 - pctPending - pctProgress - pctResolved);

    const recentRequests = data.requests.slice(0, 5);
    const topNotices = data.notices.slice(0, 3);
    const upcomingBookings = data.bookings.filter((b) => ['confirmed', 'pending'].includes(b.status)).slice(0, 4);

    container.innerHTML = `
        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-top">
                    <span>Total Apartments</span>
                    <div class="kpi-icon">🏢</div>
                </div>
                <div class="kpi-value">${m.totalApartments}</div>
                <div class="kpi-foot">${m.occupancyRate}% occupied (${m.occupiedApartments} occupied • ${m.vacantApartments} vacant)</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top">
                    <span>Active Residents</span>
                    <div class="kpi-icon">👥</div>
                </div>
                <div class="kpi-value">${m.activeResidents}</div>
                <div class="kpi-foot">${data.residents.length} total resident records</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top">
                    <span>Open Maintenance</span>
                    <div class="kpi-icon">🛠️</div>
                </div>
                <div class="kpi-value">${m.openRequests}</div>
                <div class="kpi-foot">${m.pendingRequests} pending • ${m.inProgressRequests} in progress</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top">
                    <span>Active Bookings</span>
                    <div class="kpi-icon">📅</div>
                </div>
                <div class="kpi-value">${m.activeBookings}</div>
                <div class="kpi-foot">${m.pinnedNotices} pinned community notices</div>
            </div>
        </div>

        <div class="dashboard-grid">
            <div class="card">
                <div class="card-header">
                    <h2>Recent Maintenance Requests</h2>
                    <button type="button" class="btn btn-secondary btn-sm" data-nav-target="maintenance">View All →</button>
                </div>
                <div class="table-wrap">
                    ${recentRequests.length === 0 ? `
                        <div class="empty-state">
                            <p>No maintenance requests submitted yet.</p>
                        </div>
                    ` : `
                        <table>
                            <thead>
                                <tr>
                                    <th>Issue</th>
                                    <th>Resident / Unit</th>
                                    <th>Priority</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${recentRequests.map((r) => `
                                    <tr>
                                        <td>
                                            <strong>${escapeHtml(r.title)}</strong>
                                            <div style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(formatLabel(r.category))}</div>
                                        </td>
                                        <td>
                                            ${escapeHtml(r.resident?.full_name || 'Resident')}
                                            <div style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(r.apartment?.unit_number || 'Unassigned')}</div>
                                        </td>
                                        <td><span class="badge ${getStatusBadgeClass(r.priority)}">${escapeHtml(r.priority)}</span></td>
                                        <td><span class="badge ${getStatusBadgeClass(r.status)}">${escapeHtml(formatLabel(r.status))}</span></td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 20px;">
                <div class="card">
                    <div class="card-header">
                        <h2>Maintenance Breakdown</h2>
                    </div>
                    <div class="card-body">
                        <div style="font-size: 0.88rem; color: var(--text-secondary);">
                            ${data.requests.length} total requests tracked across the community
                        </div>
                        <div class="status-bar-track" aria-label="Maintenance status distribution">
                            <div class="status-bar-seg" style="width: ${pctPending}%; background: var(--warning);"></div>
                            <div class="status-bar-seg" style="width: ${pctProgress}%; background: var(--info);"></div>
                            <div class="status-bar-seg" style="width: ${pctResolved}%; background: var(--success);"></div>
                            <div class="status-bar-seg" style="width: ${pctRejected}%; background: var(--danger);"></div>
                        </div>
                        <div class="legend-list">
                            <div class="legend-item"><span><span class="legend-dot" style="background: var(--warning);"></span>Pending</span><strong>${m.pendingRequests}</strong></div>
                            <div class="legend-item"><span><span class="legend-dot" style="background: var(--info);"></span>In Progress</span><strong>${m.inProgressRequests}</strong></div>
                            <div class="legend-item"><span><span class="legend-dot" style="background: var(--success);"></span>Resolved</span><strong>${m.resolvedRequests}</strong></div>
                            <div class="legend-item"><span><span class="legend-dot" style="background: var(--danger);"></span>Rejected</span><strong>${m.rejectedRequests}</strong></div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <h2>Upcoming Facility Bookings</h2>
                        <button type="button" class="btn btn-secondary btn-sm" data-nav-target="facilities">Manage →</button>
                    </div>
                    <div class="card-body">
                        ${upcomingBookings.length === 0 ? `<p style="color: var(--text-muted); font-size: 0.9rem;">No upcoming reservations.</p>` : `
                            <div style="display: flex; flex-direction: column; gap: 10px;">
                                ${upcomingBookings.map((b) => `
                                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--bg-surface-alt);">
                                        <div>
                                            <strong style="font-size: 0.9rem;">${escapeHtml(b.facility?.name || 'Facility')}</strong>
                                            <div style="font-size: 0.8rem; color: var(--text-muted);">
                                                ${escapeHtml(b.resident?.full_name || 'Resident')} • ${formatDate(b.booking_date)} (${formatTime(b.start_time)}–${formatTime(b.end_time)})
                                            </div>
                                        </div>
                                        <span class="badge ${getStatusBadgeClass(b.status)}">${escapeHtml(b.status)}</span>
                                    </div>
                                `).join('')}
                            </div>
                        `}
                    </div>
                </div>
            </div>
        </div>

        <div class="card" style="margin-top: 20px;">
            <div class="card-header">
                <h2>Latest Community Notices</h2>
                <button type="button" class="btn btn-secondary btn-sm" data-nav-target="notices">Noticeboard →</button>
            </div>
            <div class="card-body">
                ${topNotices.length === 0 ? `<p style="color: var(--text-muted);">No notices published yet.</p>` : `
                    <div class="cards-grid">
                        ${topNotices.map((n) => `
                            <div class="notice-card ${n.is_pinned ? 'pinned' : ''}">
                                <div class="notice-meta">
                                    <span class="badge ${getStatusBadgeClass(n.category)}">${escapeHtml(n.category)}</span>
                                    ${n.is_pinned ? '<span class="badge badge-primary">📌 Pinned</span>' : ''}
                                </div>
                                <h3>${escapeHtml(n.title)}</h3>
                                <p class="notice-body">${escapeHtml(n.content)}</p>
                                <div class="notice-footer">
                                    <span>Posted ${formatDate(n.created_at)}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `}
            </div>
        </div>
    `;

    container.querySelectorAll('[data-nav-target]').forEach((btn) => {
        btn.addEventListener('click', () => ctx.navigate(btn.dataset.navTarget));
    });
}

function renderResidentDashboard(container, ctx, { requests, notices, bookings }) {
    const apt = ctx.profile.apartment;
    const openReq = requests.filter((r) => ['pending', 'in_progress'].includes(r.status));
    const activeBookings = bookings.filter((b) => ['confirmed', 'pending'].includes(b.status));
    const latestNotices = notices.slice(0, 3);

    container.innerHTML = `
        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-top">
                    <span>My Apartment</span>
                    <div class="kpi-icon">🏠</div>
                </div>
                <div class="kpi-value">${apt ? escapeHtml(apt.unit_number) : 'Unassigned'}</div>
                <div class="kpi-foot">${apt ? `${escapeHtml(apt.block)} • Floor ${apt.floor} • ${apt.bedrooms} Bed` : 'Contact admin for unit assignment'}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top">
                    <span>Monthly Dues</span>
                    <div class="kpi-icon">💳</div>
                </div>
                <div class="kpi-value">${apt ? formatCurrency(apt.monthly_dues) : '$0.00'}</div>
                <div class="kpi-foot">Due on the 5th of each month</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top">
                    <span>My Open Tickets</span>
                    <div class="kpi-icon">🛠️</div>
                </div>
                <div class="kpi-value">${openReq.length}</div>
                <div class="kpi-foot">${requests.length} total submitted requests</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-top">
                    <span>My Bookings</span>
                    <div class="kpi-icon">📅</div>
                </div>
                <div class="kpi-value">${activeBookings.length}</div>
                <div class="kpi-foot">Upcoming facility reservations</div>
            </div>
        </div>

        <div class="dashboard-grid">
            <div class="card">
                <div class="card-header">
                    <h2>My Maintenance Requests</h2>
                    <button type="button" class="btn btn-secondary btn-sm" data-nav-target="maintenance">Manage →</button>
                </div>
                <div class="table-wrap">
                    ${requests.length === 0 ? `
                        <div class="empty-state">
                            <p>You have not submitted any maintenance requests yet.</p>
                        </div>
                    ` : `
                        <table>
                            <thead>
                                <tr>
                                    <th>Request</th>
                                    <th>Priority</th>
                                    <th>Status</th>
                                    <th>Admin Notes</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${requests.slice(0, 5).map((r) => `
                                    <tr>
                                        <td>
                                            <strong>${escapeHtml(r.title)}</strong>
                                            <div style="font-size: 0.78rem; color: var(--text-muted);">${formatDate(r.created_at)}</div>
                                        </td>
                                        <td><span class="badge ${getStatusBadgeClass(r.priority)}">${escapeHtml(r.priority)}</span></td>
                                        <td><span class="badge ${getStatusBadgeClass(r.status)}">${escapeHtml(formatLabel(r.status))}</span></td>
                                        <td style="font-size: 0.85rem; color: var(--text-secondary);">${escapeHtml(r.admin_notes || '—')}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `}
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2>Upcoming Facility Bookings</h2>
                    <button type="button" class="btn btn-secondary btn-sm" data-nav-target="facilities">Book Facility →</button>
                </div>
                <div class="card-body">
                    ${activeBookings.length === 0 ? `
                        <div class="empty-state">
                            <p>No upcoming bookings. Reserve the clubhouse, gym, or rooftop lounge anytime!</p>
                        </div>
                    ` : `
                        <div style="display: flex; flex-direction: column; gap: 10px;">
                            ${activeBookings.slice(0, 5).map((b) => `
                                <div style="display: flex; justify-content: space-between; align-items: center; padding: 11px 12px; border-radius: var(--radius-sm); background: var(--bg-surface-alt);">
                                    <div>
                                        <strong>${escapeHtml(b.facility?.name || 'Facility')}</strong>
                                        <div style="font-size: 0.8rem; color: var(--text-muted);">
                                            ${formatDate(b.booking_date)} • ${formatTime(b.start_time)} – ${formatTime(b.end_time)}
                                        </div>
                                    </div>
                                    <span class="badge ${getStatusBadgeClass(b.status)}">${escapeHtml(b.status)}</span>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>
            </div>
        </div>

        <div class="card" style="margin-top: 20px;">
            <div class="card-header">
                <h2>Community Noticeboard</h2>
                <button type="button" class="btn btn-secondary btn-sm" data-nav-target="notices">All Notices →</button>
            </div>
            <div class="card-body">
                ${latestNotices.length === 0 ? `<p style="color: var(--text-muted);">No notices available.</p>` : `
                    <div class="cards-grid">
                        ${latestNotices.map((n) => `
                            <div class="notice-card ${n.is_pinned ? 'pinned' : ''}">
                                <div class="notice-meta">
                                    <span class="badge ${getStatusBadgeClass(n.category)}">${escapeHtml(n.category)}</span>
                                    ${n.is_pinned ? '<span class="badge badge-primary">📌 Pinned</span>' : ''}
                                </div>
                                <h3>${escapeHtml(n.title)}</h3>
                                <p class="notice-body">${escapeHtml(n.content)}</p>
                                <div class="notice-footer">
                                    <span>Posted ${formatDate(n.created_at)}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `}
            </div>
        </div>
    `;

    container.querySelectorAll('[data-nav-target]').forEach((btn) => {
        btn.addEventListener('click', () => ctx.navigate(btn.dataset.navTarget));
    });
}
