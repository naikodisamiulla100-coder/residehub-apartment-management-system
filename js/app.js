// ============================================================================
// ResideHub — Main Application Controller & Router
// Team C3-4 • Apartment Management System
// ============================================================================

import {
    getActiveContext,
    isSupabaseConfigured,
    signInWithEmail,
    signUpResident,
    startDemoSession,
    signOutUser,
    updateSupabaseCredentials,
    testSupabaseConnection
} from './dataService.js';
import { getSupabaseConfig } from './config.js';
import { escapeHtml, getInitials } from './utils.js';
import { initTheme, toggleTheme, openModal, closeModal, showToast } from './ui.js';

import { renderDashboardView } from './views/dashboardView.js';
import { renderApartmentsView } from './views/apartmentsView.js';
import { renderResidentsView } from './views/residentsView.js';
import { renderMaintenanceView } from './views/maintenanceView.js';
import { renderNoticesView } from './views/noticesView.js';
import { renderFacilitiesView } from './views/facilitiesView.js';
import { renderProfileView } from './views/profileView.js';

const ROUTES = {
    dashboard: {
        label: 'Dashboard',
        icon: '📊',
        subtitleAdmin: 'Community occupancy, tickets & operations overview',
        subtitleResident: 'Your unit summary, maintenance & community feed',
        roles: ['admin', 'resident'],
        render: renderDashboardView
    },
    apartments: {
        label: 'Apartments',
        icon: '🏢',
        subtitleAdmin: 'Manage apartment units, blocks, and occupancy',
        subtitleResident: 'Community apartment units & building overview',
        roles: ['admin', 'resident'],
        render: renderApartmentsView
    },
    residents: {
        label: 'Residents',
        icon: '👥',
        subtitleAdmin: 'Add, update, and remove resident records',
        subtitleResident: '',
        roles: ['admin'],
        render: renderResidentsView
    },
    maintenance: {
        label: 'Maintenance',
        icon: '🛠️',
        subtitleAdmin: 'Review, assign, and resolve resident maintenance tickets',
        subtitleResident: 'Submit and track maintenance requests for your unit',
        roles: ['admin', 'resident'],
        render: renderMaintenanceView
    },
    notices: {
        label: 'Notices',
        icon: '📢',
        subtitleAdmin: 'Publish, pin, and manage community announcements',
        subtitleResident: 'Latest announcements, alerts, and event updates',
        roles: ['admin', 'resident'],
        render: renderNoticesView
    },
    facilities: {
        label: 'Facilities',
        icon: '🏛️',
        subtitleAdmin: 'Manage shared amenities and view all resident bookings',
        subtitleResident: 'Browse amenities and reserve available time slots',
        roles: ['admin', 'resident'],
        render: renderFacilitiesView
    },
    profile: {
        label: 'My Profile',
        icon: '⚙️',
        subtitleAdmin: 'Account preferences & Supabase configuration',
        subtitleResident: 'Personal details, unit info & system settings',
        roles: ['admin', 'resident'],
        render: renderProfileView
    }
};

let currentRoute = 'dashboard';
let appContext = null;

// ============================================================================
// INITIALIZATION
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    bindAuthListeners();
    bindShellListeners();
    bootstrapApp();
});

async function bootstrapApp() {
    updateConnectionBadge();
    try {
        const ctx = await getActiveContext();
        if (ctx.mode === 'unauthenticated' || !ctx.profile) {
            showAuthView();
        } else {
            appContext = ctx;
            showAppShell();
            await navigate(currentRoute);
        }
    } catch (err) {
        showToast(err.message || 'Failed to initialize session.', 'error');
        showAuthView();
    }
}

function updateConnectionBadge() {
    const badge = document.getElementById('auth-connection-badge');
    const text = document.getElementById('auth-connection-text');
    if (!badge || !text) return;

    if (isSupabaseConfigured()) {
        badge.classList.add('connected');
        text.textContent = 'Supabase Configured';
    } else {
        badge.classList.remove('connected');
        text.textContent = 'Demo Ready (No DB Key)';
    }
}

// ============================================================================
// AUTH VIEW LOGIC
// ============================================================================

function showAuthView() {
    document.getElementById('auth-view').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
    updateConnectionBadge();
}

function showAppShell() {
    document.getElementById('auth-view').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    renderSidebar();
}

function bindAuthListeners() {
    // Tab switching (Sign In vs Resident Sign Up)
    document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.authTab;
            document.querySelectorAll('[data-auth-tab]').forEach((t) => {
                const active = t.dataset.authTab === target;
                t.classList.toggle('active', active);
                t.setAttribute('aria-selected', String(active));
            });
            document.getElementById('login-form').classList.toggle('hidden', target !== 'login');
            document.getElementById('signup-form').classList.toggle('hidden', target !== 'signup');
        });
    });

    // Sign In
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('login-error');
        const btn = document.getElementById('login-submit-btn');
        errBox.classList.add('hidden');
        btn.disabled = true;

        try {
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            await signInWithEmail(email, password);
            currentRoute = 'dashboard';
            showToast('Welcome back!', 'success');
            await bootstrapApp();
        } catch (err) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
        } finally {
            btn.disabled = false;
        }
    });

    // Resident Sign Up
    document.getElementById('signup-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('signup-error');
        const btn = document.getElementById('signup-submit-btn');
        errBox.classList.add('hidden');
        btn.disabled = true;

        try {
            const fullName = document.getElementById('signup-name').value;
            const email = document.getElementById('signup-email').value;
            const phone = document.getElementById('signup-phone').value;
            const password = document.getElementById('signup-password').value;
            const result = await signUpResident({ fullName, email, phone, password });

            if (result.session) {
                currentRoute = 'dashboard';
                showToast('Account created! Welcome to ResideHub.', 'success');
                await bootstrapApp();
            } else {
                showToast('Check your email to confirm your account, then Sign In.', 'info', 6000);
                document.querySelector('[data-auth-tab="login"]').click();
            }
        } catch (err) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
        } finally {
            btn.disabled = false;
        }
    });

    // Demo Quick Launch
    document.getElementById('demo-admin-btn').addEventListener('click', async () => {
        startDemoSession('admin');
        currentRoute = 'dashboard';
        showToast('Entered Demo Sandbox as Administrator.', 'info');
        await bootstrapApp();
    });

    document.getElementById('demo-resident-btn').addEventListener('click', async () => {
        startDemoSession('resident');
        currentRoute = 'dashboard';
        showToast('Entered Demo Sandbox as Resident (Aarav Sharma).', 'info');
        await bootstrapApp();
    });

    document.getElementById('open-supabase-config-btn').addEventListener('click', openSupabaseConfigModal);
}

// ============================================================================
// APP SHELL & NAVIGATION
// ============================================================================

function bindShellListeners() {
    document.getElementById('theme-toggle-btn').addEventListener('click', toggleTheme);

    document.getElementById('logout-btn').addEventListener('click', async () => {
        await signOutUser();
        appContext = null;
        currentRoute = 'dashboard';
        showToast('Signed out.', 'info');
        showAuthView();
    });

    document.getElementById('sidebar-config-btn').addEventListener('click', openSupabaseConfigModal);

    // Demo Role Switcher
    document.querySelectorAll('[data-switch-role]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const nextRole = btn.dataset.switchRole;
            startDemoSession(nextRole);
            currentRoute = 'dashboard';
            showToast(`Switched Demo view to ${nextRole === 'admin' ? 'Administrator' : 'Resident'}.`, 'info');
            await bootstrapApp();
        });
    });

    // Mobile Sidebar Drawer
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const openDrawer = () => {
        sidebar.classList.add('open');
        backdrop.classList.remove('hidden');
    };
    const closeDrawer = () => {
        sidebar.classList.remove('open');
        backdrop.classList.add('hidden');
    };

    document.getElementById('mobile-menu-btn').addEventListener('click', openDrawer);
    document.getElementById('sidebar-close-btn').addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', closeDrawer);

    // Modal Close (Button, Backdrop, Escape key)
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('app-modal').addEventListener('click', (e) => {
        if (e.target.id === 'app-modal') closeModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !document.getElementById('app-modal').classList.contains('hidden')) {
            closeModal();
        }
    });
}

function renderSidebar() {
    const profile = appContext.profile;
    const isAdmin = profile.role === 'admin';
    const isDemo = appContext.mode === 'demo';

    document.getElementById('sidebar-role-label').textContent = isAdmin ? 'Administrator Portal' : 'Resident Portal';
    document.getElementById('sidebar-user-avatar').textContent = getInitials(profile.full_name);
    document.getElementById('sidebar-user-name').textContent = profile.full_name;
    document.getElementById('sidebar-user-detail').textContent = isAdmin
        ? 'Administrator'
        : `Resident • ${profile.apartment?.unit_number || 'Unassigned'}`;

    const modePill = document.getElementById('app-mode-pill');
    const modeText = document.getElementById('app-mode-text');
    modePill.classList.toggle('live', !isDemo);
    modeText.textContent = isDemo ? 'Demo Sandbox' : 'Live Supabase';

    const switcher = document.getElementById('demo-role-switcher');
    switcher.classList.toggle('hidden', !isDemo);
    if (isDemo) {
        switcher.querySelectorAll('[data-switch-role]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.switchRole === profile.role);
        });
    }

    const nav = document.getElementById('sidebar-nav');
    nav.innerHTML = Object.entries(ROUTES)
        .filter(([, cfg]) => cfg.roles.includes(profile.role))
        .map(([key, cfg]) => `
            <button type="button" class="nav-item ${currentRoute === key ? 'active' : ''}" data-route="${key}">
                <span class="nav-item-left">
                    <span>${cfg.icon}</span>
                    <span>${escapeHtml(cfg.label)}</span>
                </span>
            </button>
        `)
        .join('');

    nav.querySelectorAll('[data-route]').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.getElementById('sidebar').classList.remove('open');
            document.getElementById('sidebar-backdrop').classList.add('hidden');
            navigate(btn.dataset.route);
        });
    });
}

async function navigate(routeKey) {
    if (!appContext?.profile) return;
    const role = appContext.profile.role;
    const route = ROUTES[routeKey] && ROUTES[routeKey].roles.includes(role)
        ? routeKey
        : 'dashboard';

    currentRoute = route;
    const cfg = ROUTES[route];

    // Update active nav highlight
    document.querySelectorAll('.nav-item').forEach((el) => {
        el.classList.toggle('active', el.dataset.route === route);
    });

    // Update page header
    document.getElementById('page-title').textContent = cfg.label;
    document.getElementById('page-subtitle').textContent =
        role === 'admin' ? cfg.subtitleAdmin : cfg.subtitleResident;

    const container = document.getElementById('view-container');
    container.innerHTML = `<div class="card"><div class="card-body">Loading ${escapeHtml(cfg.label)}…</div></div>`;

    const viewContext = {
        ...appContext,
        navigate,
        refreshApp: bootstrapApp,
        openSupabaseConfig: openSupabaseConfigModal,
        onProfileUpdated: (updated) => {
            appContext.profile = { ...appContext.profile, ...updated };
            renderSidebar();
        },
        setTopbarAction: (label, handler) => {
            const slot = document.getElementById('topbar-action-slot');
            slot.innerHTML = `<button type="button" class="btn btn-primary btn-sm">${escapeHtml(label)}</button>`;
            slot.querySelector('button').addEventListener('click', handler);
        },
        clearTopbarAction: () => {
            document.getElementById('topbar-action-slot').innerHTML = '';
        }
    };

    try {
        await cfg.render(container, viewContext);
    } catch (err) {
        container.innerHTML = `
            <div class="card">
                <div class="card-body">
                    <div class="form-alert" style="margin-bottom:0;">
                        <strong>Error loading ${escapeHtml(cfg.label)}:</strong> ${escapeHtml(err.message)}
                    </div>
                </div>
            </div>
        `;
    }
}

// ============================================================================
// SUPABASE CONFIGURATION MODAL
// ============================================================================

function openSupabaseConfigModal() {
    const cfg = getSupabaseConfig();
    openModal({
        title: 'Configure Live Supabase Project',
        html: `
            <p class="form-hint" style="margin-bottom: 14px;">
                Connect your own Supabase PostgreSQL + Auth project by pasting your Project URL and Public Anon Key (found in <strong>Supabase Dashboard → Project Settings → API</strong>).
            </p>
            <form id="sb-config-form">
                <div class="form-group">
                    <label for="sb-url">Supabase Project URL</label>
                    <input type="url" id="sb-url" value="${escapeHtml(cfg.url)}" placeholder="https://your-project-ref.supabase.co" />
                </div>
                <div class="form-group">
                    <label for="sb-key">Supabase Public Anon Key</label>
                    <textarea id="sb-key" style="min-height: 76px;" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...">${escapeHtml(cfg.anonKey)}</textarea>
                </div>
                <div id="sb-test-status" style="font-size: 0.84rem; margin-bottom: 12px;"></div>
                <div class="modal-footer" style="justify-content: space-between;">
                    <button type="button" class="btn btn-ghost btn-sm" id="sb-clear-btn">Clear Credentials</button>
                    <div style="display:flex; gap:8px;">
                        <button type="button" class="btn btn-secondary" id="sb-cancel-btn">Cancel</button>
                        <button type="submit" class="btn btn-primary">Save &amp; Test</button>
                    </div>
                </div>
            </form>
        `,
        onMount(body) {
            body.querySelector('#sb-cancel-btn').addEventListener('click', closeModal);
            body.querySelector('#sb-clear-btn').addEventListener('click', () => {
                updateSupabaseCredentials('', '');
                updateConnectionBadge();
                showToast('Supabase credentials cleared.', 'info');
                closeModal();
            });
            body.querySelector('#sb-config-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const url = body.querySelector('#sb-url').value.trim();
                const key = body.querySelector('#sb-key').value.trim();
                const statusEl = body.querySelector('#sb-test-status');

                updateSupabaseCredentials(url, key);
                updateConnectionBadge();

                if (!url || !key) {
                    showToast('Credentials cleared.', 'info');
                    closeModal();
                    return;
                }

                statusEl.textContent = 'Testing connection…';
                const res = await testSupabaseConnection();
                if (res.ok) {
                    showToast('Connected to Supabase! You can now Sign In or Sign Up.', 'success');
                    await signOutUser();
                    closeModal();
                    await bootstrapApp();
                } else {
                    statusEl.innerHTML = `<span style="color: var(--warning);">Saved credentials, but check failed: ${escapeHtml(res.message)}. Ensure you ran schema.sql and rls_policies.sql.</span>`;
                }
            });
        }
    });
}
