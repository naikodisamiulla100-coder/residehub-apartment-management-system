// ============================================================================
// ResideHub — UI Helpers (Toasts, Modals, Theme Management)
// ============================================================================

import { escapeHtml } from './utils.js';

const THEME_KEY = 'residehub_theme';

export function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(saved);
}

export function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    return next;
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
        btn.textContent = theme === 'dark' ? '☀️' : '🌙';
        btn.title = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    }
}

export function showToast(message, type = 'info', durationMs = 3800) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span>${escapeHtml(message)}</span>
        <button type="button" class="btn btn-ghost btn-sm" aria-label="Dismiss">✕</button>
    `;

    const dismiss = () => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    };

    toast.querySelector('button').addEventListener('click', dismiss);
    container.appendChild(toast);

    if (durationMs > 0) {
        setTimeout(dismiss, durationMs);
    }
}

export function openModal({ title, html, onMount }) {
    const overlay = document.getElementById('app-modal');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');

    titleEl.textContent = title;
    bodyEl.innerHTML = html;
    overlay.classList.remove('hidden');

    if (typeof onMount === 'function') {
        onMount(bodyEl);
    }

    const firstInput = bodyEl.querySelector('input, select, textarea, button');
    if (firstInput) firstInput.focus();
}

export function closeModal() {
    const overlay = document.getElementById('app-modal');
    const bodyEl = document.getElementById('modal-body');
    overlay.classList.add('hidden');
    bodyEl.innerHTML = '';
}

export function confirmAction({ title = 'Confirm Action', message, confirmLabel = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
        openModal({
            title,
            html: `
                <p style="color: var(--text-secondary); margin-bottom: 18px;">${escapeHtml(message)}</p>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="confirm-cancel-btn">Cancel</button>
                    <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-ok-btn">${escapeHtml(confirmLabel)}</button>
                </div>
            `,
            onMount(body) {
                body.querySelector('#confirm-cancel-btn').addEventListener('click', () => {
                    closeModal();
                    resolve(false);
                });
                body.querySelector('#confirm-ok-btn').addEventListener('click', () => {
                    closeModal();
                    resolve(true);
                });
            }
        });
    });
}
