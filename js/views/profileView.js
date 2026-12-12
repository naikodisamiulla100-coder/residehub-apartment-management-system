// ============================================================================
// ResideHub — My Profile & System Settings View
// ============================================================================

import {
    updateOwnProfile,
    isDemoModeActive,
    resetDemoSandbox,
    testSupabaseConnection
} from '../dataService.js';
import { getSupabaseConfig } from '../config.js';
import { escapeHtml, formatDate, formatCurrency, getStatusBadgeClass } from '../utils.js';
import { confirmAction, showToast } from '../ui.js';

export async function renderProfileView(container, ctx) {
    ctx.clearTopbarAction();
    const p = ctx.profile;
    const apt = p.apartment;
    const isDemo = isDemoModeActive();
    const cfg = getSupabaseConfig();

    container.innerHTML = `
        <div class="dashboard-grid">
            <div class="card">
                <div class="card-header">
                    <h2>Personal Details</h2>
                    <span class="badge ${getStatusBadgeClass(p.status)}">${escapeHtml(p.role)} • ${escapeHtml(p.status)}</span>
                </div>
                <div class="card-body">
                    <form id="profile-form">
                        <div class="form-row">
                            <div class="form-group">
                                <label for="prof-name">Full Name</label>
                                <input type="text" id="prof-name" required value="${escapeHtml(p.full_name)}" />
                            </div>
                            <div class="form-group">
                                <label for="prof-email">Email Address</label>
                                <input type="email" id="prof-email" readonly value="${escapeHtml(p.email)}" />
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="prof-phone">Phone Number</label>
                                <input type="tel" id="prof-phone" value="${escapeHtml(p.phone || '')}" placeholder="+1-555-0123" />
                            </div>
                            <div class="form-group">
                                <label for="prof-emergency">Emergency Contact</label>
                                <input type="text" id="prof-emergency" value="${escapeHtml(p.emergency_contact || '')}" placeholder="Name &amp; phone number" />
                            </div>
                        </div>
                        <button type="submit" class="btn btn-primary">Save Profile Changes</button>
                    </form>
                </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 20px;">
                <div class="card">
                    <div class="card-header">
                        <h2>Unit &amp; Residency Info</h2>
                    </div>
                    <div class="card-body">
                        ${apt ? `
                            <div style="display:grid; gap: 8px; font-size: 0.92rem;">
                                <div><strong>Unit Number:</strong> ${escapeHtml(apt.unit_number)} (${escapeHtml(apt.block)})</div>
                                <div><strong>Floor &amp; Size:</strong> Floor ${apt.floor} • ${apt.bedrooms} Bed • ${apt.area_sqft} sq.ft</div>
                                <div><strong>Monthly Dues:</strong> ${formatCurrency(apt.monthly_dues)}</div>
                                <div><strong>Move-In Date:</strong> ${formatDate(p.move_in_date)}</div>
                            </div>
                        ` : `
                            <p style="color: var(--text-muted); font-size: 0.9rem;">
                                ${p.role === 'admin'
                                    ? 'Administrator accounts manage all community units and do not require an apartment assignment.'
                                    : 'No apartment unit assigned yet. Please contact your community administrator.'}
                            </p>
                        `}
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <h2>Backend &amp; Security Status</h2>
                    </div>
                    <div class="card-body" style="display:grid; gap: 12px;">
                        <div style="font-size: 0.9rem;">
                            <strong>Active Mode:</strong>
                            ${isDemo
                                ? '<span class="badge badge-warning">Local Demo Sandbox</span>'
                                : '<span class="badge badge-success">Live Supabase PostgreSQL + RLS</span>'}
                        </div>
                        <div style="font-size: 0.84rem; color: var(--text-secondary);">
                            ${cfg.url ? `Connected URL: <code>${escapeHtml(cfg.url)}</code>` : 'No Supabase project URL configured yet.'}
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap: 10px;">
                            <button type="button" class="btn btn-secondary btn-sm" id="prof-config-sb-btn">
                                ⚙️ Configure Supabase
                            </button>
                            <button type="button" class="btn btn-secondary btn-sm" id="prof-test-sb-btn">
                                🔌 Test Connection
                            </button>
                            ${isDemo ? `
                                <button type="button" class="btn btn-danger btn-sm" id="prof-reset-demo-btn">
                                    ↺ Reset Demo Data
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    container.querySelector('#profile-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            const updated = await updateOwnProfile(p.id, {
                full_name: container.querySelector('#prof-name').value,
                phone: container.querySelector('#prof-phone').value,
                emergency_contact: container.querySelector('#prof-emergency').value
            });
            ctx.onProfileUpdated(updated);
            showToast('Profile saved.', 'success');
        } catch (err) {
            showToast(err.message, 'error');
        }
    });

    container.querySelector('#prof-config-sb-btn').addEventListener('click', () => {
        ctx.openSupabaseConfig();
    });

    container.querySelector('#prof-test-sb-btn').addEventListener('click', async () => {
        const res = await testSupabaseConnection();
        showToast(res.message, res.ok ? 'success' : 'warning');
    });

    const resetBtn = container.querySelector('#prof-reset-demo-btn');
    if (resetBtn) {
        resetBtn.addEventListener('click', async () => {
            const ok = await confirmAction({
                title: 'Reset Demo Sandbox',
                message: 'Restore all apartments, residents, requests, notices, and bookings to the initial sample dataset?',
                confirmLabel: 'Reset Data',
                danger: true
            });
            if (!ok) return;
            resetDemoSandbox();
            showToast('Demo sandbox data restored.', 'success');
            ctx.refreshApp();
        });
    }
}
