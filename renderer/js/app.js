/**
 * app.js — Application router, session state, sidebar nav, toast system.
 *
 * Loaded as type="module" from index.html.
 * Manages:
 *  - Login / logout flow
 *  - Client-side SPA routing (hash-based)
 *  - Sidebar active state + collapse toggle
 *  - Global toast notification queue
 *  - Session user object (shared across page modules)
 */

import { api } from "./api.js";

// ─── Session state (module-level singleton) ───────────────────────────────────
export let currentUser = null;

// ─── Page module registry ─────────────────────────────────────────────────────
const PAGE_MODULES = {
  dashboard: "./dashboard.js",
  students:  "./students.js",
  courses:   "./courses.js",
  grades:    "./grades.js",
  fees:      "./fees.js",
  reports:   "./reports.js",
  profile:   "./profile.js",
  users:     "./users.js",
  lecturer:  "./lecturer.js",
};

// ─── DOM references ───────────────────────────────────────────────────────────
let loginScreen, appShell, mainContent, topbarUserName,
  topbarUserRole, topbarAvatar, sidebar, topbar;

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  loginScreen = document.getElementById("login-screen");
  appShell = document.getElementById("app-shell");
  mainContent = document.getElementById("main-content");
  topbarUserName = document.getElementById("topbar-user-name");
  topbarUserRole = document.getElementById("topbar-user-role");
  topbarAvatar = document.getElementById("topbar-avatar");
  sidebar = document.getElementById("sidebar");
  topbar = document.getElementById("topbar");

  bindEvents();
  await checkSession();
}

// ─── Session management ───────────────────────────────────────────────────────

async function checkSession() {
  try {
    const user = await api.get("/auth/me");
    onLoginSuccess(user);
  } catch {
    // If /auth/me fails, try local data as a hint, or just show login
    const localUser = localStorage.getItem("educore-currentUser");
    if (localUser) {
      try {
        const user = JSON.parse(localUser);
        onLoginSuccess(user);
      } catch {
        showLogin();
      }
    } else {
      showLogin();
    }
  }
}

function showLogin() {
  loginScreen.style.display = "flex";
  appShell.style.display = "none";
}

function showApp() {
  loginScreen.style.display = "none";
  appShell.style.display = "flex";
}

function onLoginSuccess(user) {
  if (!user) return;
  currentUser = user;
  localStorage.setItem("educore-currentUser", JSON.stringify(user));
  updateTopbarUser(user);
  applyRoleRestrictions(user);
  showApp();

  // Default landing page per role
  const defaultPage = {
    student:  "grades",
    lecturer: "lecturer",
    staff:    "fees",
  }[user.role] || "dashboard";

  const hash = window.location.hash.replace("#", "");
  if (!hash || !PAGE_MODULES[hash]) {
    window.location.hash = `#${defaultPage}`;
  }
  routeToHash();
}

const ROLE_PAGES = {
  admin:    ["dashboard","students","courses","grades","fees","reports","users","profile"],
  staff:    ["dashboard","students","fees","reports","profile"],
  lecturer: ["lecturer","profile"],
  viewer:   ["students","courses","grades","fees","reports","profile"],
  student:  ["grades","fees","reports","profile"],
};

function applyRoleRestrictions(user) {
  const role = user.role;

  // Admin-only section (User Accounts)
  document.querySelectorAll(".admin-only").forEach(el => {
    el.style.display = role === "admin" ? "" : "none";
  });

  const allowed = ROLE_PAGES[role] || ["dashboard","profile"];

  document.querySelectorAll("[data-page]").forEach(link => {
    const p = link.dataset.page;
    const visible = allowed.includes(p);
    // Hide the link itself
    link.style.display = visible ? "" : "none";
    // Hide the preceding section label if ALL links in that group are hidden
  });

  // Re-label sidebar items contextually
  const gradesLink = document.querySelector("[data-page='grades'] .sidebar__nav-item__label");
  if (gradesLink) {
    gradesLink.textContent = role === "student" ? "My Units & Grades" : "Grades & Enrollments";
  }
  
  const feesLink = document.querySelector("[data-page='fees'] .sidebar__nav-item__label");
  if (feesLink) {
    feesLink.textContent = role === "student" ? "My Fee Account" : "Fee Management";
  }

  // Hide section labels that have no visible items beneath them
  document.querySelectorAll(".sidebar__section-label").forEach(label => {
    let next = label.nextElementSibling;
    let hasVisible = false;
    while (next && !next.classList.contains("sidebar__section-label")) {
      if (next.tagName === "A" && next.style.display !== "none") hasVisible = true;
      // also check anchors inside wrapper divs
      if (next.tagName === "DIV") {
        const inner = next.querySelectorAll("a[data-page]");
        inner.forEach(a => { if (a.style.display !== "none") hasVisible = true; });
      }
      next = next.nextElementSibling;
    }
    label.style.display = hasVisible ? "" : "none";
  });
}

function updateTopbarUser(user) {
  topbarUserName.textContent = user.full_name;
  topbarUserRole.textContent = user.role;
  topbarAvatar.textContent = user.full_name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

// ─── Login form handling ──────────────────────────────────────────────────────

function bindEvents() {
  // Login form
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = document.getElementById("login-username").value.trim();
      const password = document.getElementById("login-password").value;
      const submitBtn = loginForm.querySelector("button[type=submit]");

      loginError.classList.remove("login-card__error--visible");
      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in…";

      try {
        const user = await api.post("/auth/login", { username, password });
        onLoginSuccess(user);
      } catch (err) {
        loginError.textContent = err.message;
        loginError.classList.add("login-card__error--visible");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In";
      }
    });
  }

  // Logout button
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await api.post("/auth/logout").catch(() => { });
      currentUser = null;
      localStorage.removeItem("educore-currentUser");
      window.location.hash = "";
      showLogin();
    });
  }

  // Sidebar nav item clicks
  document.querySelectorAll("[data-page]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const page = link.dataset.page;
      window.location.hash = `#${page}`;
    });
  });

  // Sidebar collapse toggle
  const collapseBtn = document.getElementById("sidebar-collapse-btn");
  if (collapseBtn) {
    collapseBtn.addEventListener("click", toggleSidebar);
  }

  // Hash-based routing
  window.addEventListener("hashchange", routeToHash);
}

// ─── Sidebar collapse ─────────────────────────────────────────────────────────

function toggleSidebar() {
  const isCollapsed = sidebar.classList.toggle("sidebar--collapsed");
  topbar.classList.toggle("topbar--sidebar-collapsed", isCollapsed);
  mainContent.classList.toggle("main-content--sidebar-collapsed", isCollapsed);
  const label = document.getElementById("sidebar-collapse-label");
  if (label) label.textContent = isCollapsed ? "Expand" : "Collapse";
  
  // Toggle Collapse Icon
  const icon = document.querySelector("#sidebar-collapse-btn i");
  if (icon) {
    icon.setAttribute("data-lucide", isCollapsed ? "panel-left-open" : "panel-left-close");
    if (window.lucide) window.lucide.createIcons();
  }
}

// ─── SPA routing ─────────────────────────────────────────────────────────────

let currentPageModule = null;

async function routeToHash() {
  if (!currentUser) return; // Wait until logged in
  
  let hash = window.location.hash.replace("#", "") || "dashboard";
  let page = PAGE_MODULES[hash] ? hash : "dashboard";

  const allowed = ROLE_PAGES[currentUser.role] || ["profile"];
  if (!allowed.includes(page)) {
    const defaultPage = {
      student:  "grades",
      lecturer: "lecturer",
      staff:    "fees",
    }[currentUser.role] || "dashboard";
    window.location.hash = `#${defaultPage}`;
    return; // will re-trigger routeToHash
  }

  // Update sidebar active state
  document.querySelectorAll("[data-page]").forEach((link) => {
    link.classList.toggle("sidebar__nav-item--active", link.dataset.page === page);
  });

  // Load page HTML + JS module
  await loadPage(page);
}

async function loadPage(page) {
  const pageTitles = {
    dashboard: "Dashboard",
    students:  "Student Management",
    courses:   "Unit Management",
    grades:    "Grades & Enrollments",
    fees:      "Fee Management",
    reports:   "Reports",
    users:     "System Administration",
    lecturer:  "My Teaching Units",
  };

  // No longer setting topbarTitle as it is removed from UI
  // document.title = `educore Lite - ${pageTitles[page] || page}`;

  // Render skeleton while loading
  mainContent.innerHTML = `
    <div class="page-container">
      <div class="skeleton skeleton--title" style="width:200px; margin-bottom:20px;"></div>
      <div class="stat-grid">
        ${Array(4).fill('<div class="skeleton" style="height:90px; border-radius:8px;"></div>').join("")}
      </div>
      <div class="skeleton skeleton--row" style="height:300px; border-radius:8px;"></div>
    </div>
  `;

  try {
    // Dynamically import the page module
    const modulePath = PAGE_MODULES[page];
    const mod = await import(modulePath);
    if (mod && typeof mod.init === "function") {
      currentPageModule = mod;
      mod.init(mainContent, currentUser);
      
      // Trigger Lucide icon generation for newly loaded content
      if (window.lucide) window.lucide.createIcons();
    }
  } catch (err) {
    console.error(`[router] Failed to load page "${page}":`, err);
    mainContent.innerHTML = `
      <div class="page-container">
        <div class="empty-state">
          <div class="empty-state__illustration">⚠️</div>
          <div class="empty-state__title">Page Failed to Load</div>
          <div class="empty-state__description">${err.message}</div>
        </div>
      </div>
    `;
  }
}

// ─── Toast system ─────────────────────────────────────────────────────────────

const toastContainer = (() => {
  const el = document.createElement("div");
  el.id = "toast-container";
  document.body.appendChild(el);
  return el;
})();

/**
 * Show a toast notification.
 * @param {string} message
 * @param {'success'|'error'|'warning'} type
 * @param {number} duration — ms before auto-dismiss
 */
export function showToast(message, type = "success", duration = 3500) {
  const icons = { success: "✓", error: "✕", warning: "⚠" };

  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.innerHTML = `<span>${icons[type] || "ℹ"}</span><span>${message}</span>`;

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = `toast-out 250ms ease forwards`;
    setTimeout(() => toast.remove(), 260);
  }, duration);
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", init);


