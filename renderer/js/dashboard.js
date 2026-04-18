/**
 * dashboard.js — Dashboard page module.
 * Displays stat cards and a recent-activity summary.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

/**
 * Entry point called by the router.
 * @param {HTMLElement} container — the #main-content element
 * @param {object}      user      — current session user
 */
export async function init(container, user) {
  render(container, user);
  await loadStats(container);
}

// ─── Render skeleton layout ───────────────────────────────────────────────────

function render(container, user) {
  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">Welcome back, ${user?.full_name?.split(" ")[0] ?? "User"} 👋</h2>
          <p class="page-header__subtitle">Here's what's happening in your institution today.</p>
        </div>
      </div>

      <!-- Stat cards -->
      <div class="stat-grid" id="stat-grid">
        ${renderSkeletonCards(6)}
      </div>

      <!-- Quick links -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:8px;">
        <div class="card">
          <div class="card__header">
            <div>
              <div class="card__title">Quick Actions</div>
              <div class="card__subtitle">Common tasks</div>
            </div>
          </div>
          <div class="card__body">
            <div style="display:flex; flex-direction:column; gap:10px;">
              <a href="#students" data-page="students"
                 class="btn btn--ghost" id="qa-add-student">
                <i data-lucide="user-plus"></i> Add New Student
              </a>
              <a href="#fees" data-page="fees"
                 class="btn btn--ghost" id="qa-record-payment">
                <i data-lucide="banknote"></i> Record Payment
              </a>
              <a href="#grades" data-page="grades"
                 class="btn btn--ghost" id="qa-enter-grades">
                <i data-lucide="pencil"></i> Enter Grades
              </a>
              <a href="#reports" data-page="reports"
                 class="btn btn--ghost" id="qa-reports">
                <i data-lucide="file-text"></i> Generate Report
              </a>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card__header">
            <div>
              <div class="card__title">System Info</div>
              <div class="card__subtitle">Current session</div>
            </div>
          </div>
          <div class="card__body">
            <table style="width:100%; font-size:13px; border-collapse:collapse;">
              <tbody id="system-info-table">
                ${renderInfoRow("Logged in as", user?.full_name ?? "—")}
                ${renderInfoRow("Role", `<span class="badge badge--${user?.role}">${user?.role}</span>`)}
                ${renderInfoRow("Username", `<span class="mono">${user?.username ?? "—"}</span>`)}
                ${renderInfoRow("Session", "Active")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  // Wire quick-action nav items
  container.querySelectorAll("[data-page]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.hash = `#${link.dataset.page}`;
    });
  });
}

function renderInfoRow(label, value) {
  return `
    <tr style="border-bottom:1px solid var(--border);">
      <td style="padding:8px 0; color:var(--text-secondary); font-weight:600; width:140px;">${label}</td>
      <td style="padding:8px 0;">${value}</td>
    </tr>
  `;
}

function renderSkeletonCards(count) {
  return Array(count).fill(
    '<div class="skeleton" style="height:96px; border-radius:8px;"></div>'
  ).join("");
}

// ─── Load stats from API ──────────────────────────────────────────────────────

async function loadStats(container) {
  try {
    const stats = await api.get("/dashboard/stats");
    renderStats(container, stats);
  } catch (err) {
    showToast(`Failed to load dashboard stats: ${err.message}`, "error");
    const grid = container.querySelector("#stat-grid");
    if (grid) {
      grid.innerHTML = `
        <div style="grid-column:1/-1;">
          <div class="empty-state">
            <div class="empty-state__illustration">📊</div>
            <div class="empty-state__title">Stats Unavailable</div>
            <div class="empty-state__description">${err.message}</div>
          </div>
        </div>
      `;
    }
  }
}

function renderStats(container, stats) {
  const grid = container.querySelector("#stat-grid");
  if (!grid) return;

  const paidPct = stats.total_due > 0
    ? Math.round((stats.total_income / stats.total_due) * 100)
    : 0;

  grid.innerHTML = `
    ${statCard("graduation-cap", "Active Students",  stats.total_students,  "Students currently enrolled",            "")}
    ${statCard("book",           "Total Units",      stats.total_courses,   "Units in catalogue",                     "stat-card__icon--blue")}
    ${statCard("school",         "Total Courses",    stats.total_programs,  "Academic courses offered",               "")}
    ${statCard("alert-triangle", "Fee Defaulters",   stats.arrears_count,   "Students with outstanding fees",         "stat-card__icon--red")}
    ${statCard("banknote",       "Total Income",     formatKES(stats.total_income), "Fees collected this period",     "")}
    ${statCard("trending-up",    "Collection Rate",  `${paidPct}%`,         `${formatKES(stats.total_balance)} outstanding`, "stat-card__icon--amber")}
  `;
}

function statCard(iconName, label, value, description, iconClass) {
  return `
    <div class="stat-card">
      <div class="stat-card__icon ${iconClass}">
        <i data-lucide="${iconName}"></i>
      </div>
      <div class="stat-card__body">
        <div class="stat-card__value">${value}</div>
        <div class="stat-card__label">${label}</div>
        <div class="stat-card__delta">${description}</div>
      </div>
    </div>
  `;
}

function formatKES(amount) {
  const num = Number(amount) || 0;
  if (num >= 1_000_000) return `KES ${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000)     return `KES ${(num / 1_000).toFixed(1)}K`;
  return `KES ${num.toLocaleString()}`;
}


