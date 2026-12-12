// ============================================================================
// ResideHub — Community Notices & Announcements View
// ============================================================================

import { listNotices, createNotice, updateNotice, deleteNotice } from '../dataService.js';
import { escapeHtml, formatDate, getStatusBadgeClass } from '../utils.js';
import { openModal, closeModal, confirmAction, showToast } from '../ui.js';

export async function renderNoticesView(container, ctx) {
    const isAdmin = ctx.profile.role === 'admin';
    const notices = await listNotices();

    let searchTerm = '';
    let categoryFilter = 'all';

    if (isAdmin) {
        ctx.setTopbarAction('+ Publish Notice', () =>
            openNoticeModal(null, ctx.profile, () => renderNoticesView(container, ctx))
        );
    } else {
        ctx.clearTopbarAction();
    }

    container.innerHTML = `
        <div class="toolbar">
            <div class="toolbar-filters">
                <input type="text" id="notice-search" class="search-input" placeholder="Search notices..." />
                <select id="notice-category-filter" class="filter-select">
                    <option value="all">All Categories</option>
                    <option value="urgent">Urgent</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="event">Event</option>
                    <option value="billing">Billing</option>
                    <option value="general">General</option>
                </select>
            </div>
        </div>

        <div id="notices-grid-wrap"></div>
    `;

    const gridWrap = container.querySelector('#notices-grid-wrap');

    const renderGrid = () => {
        const filtered = notices.filter((n) => {
            const matchText =
                n.title.toLowerCase().includes(searchTerm) ||
                n.content.toLowerCase().includes(searchTerm);
            const matchCat = categoryFilter === 'all' || n.category === categoryFilter;
            return matchText && matchCat;
        });

        if (filtered.length === 0) {
            gridWrap.innerHTML = `
                <div class="card">
                    <div class="empty-state">
                        <div class="empty-state-icon">📢</div>
                        <h3>No notices available</h3>
                        <p>${isAdmin ? 'Publish a community notice using the button above.' : 'Check back later for community announcements.'}</p>
                    </div>
                </div>
            `;
            return;
        }

        gridWrap.innerHTML = `
            <div class="cards-grid">
                ${filtered.map((n) => `
                    <article class="notice-card ${n.is_pinned ? 'pinned' : ''}">
                        <div class="notice-meta">
                            <span class="badge ${getStatusBadgeClass(n.category)}">${escapeHtml(n.category)}</span>
                            ${n.is_pinned ? '<span class="badge badge-primary">📌 Pinned</span>' : ''}
                        </div>
                        <h3>${escapeHtml(n.title)}</h3>
                        <p class="notice-body">${escapeHtml(n.content)}</p>
                        <div class="notice-footer">
                            <span>Posted ${formatDate(n.created_at)}${n.expires_at ? ` • Expires ${formatDate(n.expires_at)}` : ''}</span>
                            ${isAdmin ? `
                                <div class="table-actions">
                                    <button type="button" class="btn btn-secondary btn-sm" data-edit-notice="${n.id}">Edit</button>
                                    <button type="button" class="btn btn-danger btn-sm" data-del-notice="${n.id}">Delete</button>
                                </div>
                            ` : ''}
                        </div>
                    </article>
                `).join('')}
            </div>
        `;

        if (isAdmin) {
            gridWrap.querySelectorAll('[data-edit-notice]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const notice = notices.find((x) => x.id === btn.dataset.editNotice);
                    openNoticeModal(notice, ctx.profile, () => renderNoticesView(container, ctx));
                });
            });

            gridWrap.querySelectorAll('[data-del-notice]').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const notice = notices.find((x) => x.id === btn.dataset.delNotice);
                    const ok = await confirmAction({
                        title: 'Delete Notice',
                        message: `Delete the notice "${notice.title}"?`,
                        confirmLabel: 'Delete Notice',
                        danger: true
                    });
                    if (!ok) return;
                    try {
                        await deleteNotice(notice.id);
                        showToast('Notice deleted.', 'success');
                        renderNoticesView(container, ctx);
                    } catch (err) {
                        showToast(err.message, 'error');
                    }
                });
            });
        }
    };

    container.querySelector('#notice-search').addEventListener('input', (e) => {
        searchTerm = e.target.value.trim().toLowerCase();
        renderGrid();
    });
    container.querySelector('#notice-category-filter').addEventListener('change', (e) => {
        categoryFilter = e.target.value;
        renderGrid();
    });

    renderGrid();
}

function openNoticeModal(existing, profile, onSaved) {
    const isEdit = Boolean(existing);
    openModal({
        title: isEdit ? 'Edit Community Notice' : 'Publish New Notice',
        html: `
            <form id="notice-form">
                <div class="form-group">
                    <label for="notice-title">Notice Title</label>
                    <input type="text" id="notice-title" required value="${escapeHtml(existing?.title || '')}" placeholder="e.g., Elevator Maintenance Schedule" />
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="notice-cat">Category</label>
                        <select id="notice-cat">
                            <option value="general" ${existing?.category === 'general' ? 'selected' : ''}>General</option>
                            <option value="maintenance" ${existing?.category === 'maintenance' ? 'selected' : ''}>Maintenance</option>
                            <option value="event" ${existing?.category === 'event' ? 'selected' : ''}>Community Event</option>
                            <option value="billing" ${existing?.category === 'billing' ? 'selected' : ''}>Billing / Dues</option>
                            <option value="urgent" ${existing?.category === 'urgent' ? 'selected' : ''}>Urgent Alert</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="notice-expires">Expiry Date (optional)</label>
                        <input type="date" id="notice-expires" value="${escapeHtml(existing?.expires_at || '')}" />
                    </div>
                </div>
                <div class="form-group">
                    <label for="notice-content">Announcement Message</label>
                    <textarea id="notice-content" required placeholder="Write clear details for residents...">${escapeHtml(existing?.content || '')}</textarea>
                </div>
                <div class="form-group" style="flex-direction: row; align-items: center; gap: 8px;">
                    <input type="checkbox" id="notice-pinned" style="width:auto;" ${existing?.is_pinned ? 'checked' : ''} />
                    <label for="notice-pinned" style="margin:0;">Pin this notice to the top of the board</label>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="notice-cancel-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Notice' : 'Publish Notice'}</button>
                </div>
            </form>
        `,
        onMount(body) {
            body.querySelector('#notice-cancel-btn').addEventListener('click', closeModal);
            body.querySelector('#notice-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const payload = {
                    title: body.querySelector('#notice-title').value.trim(),
                    category: body.querySelector('#notice-cat').value,
                    expires_at: body.querySelector('#notice-expires').value || null,
                    content: body.querySelector('#notice-content').value.trim(),
                    is_pinned: body.querySelector('#notice-pinned').checked,
                    author_id: profile.id
                };

                try {
                    if (isEdit) {
                        await updateNotice(existing.id, payload);
                        showToast('Notice updated.', 'success');
                    } else {
                        await createNotice(payload);
                        showToast('Notice published to community.', 'success');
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
