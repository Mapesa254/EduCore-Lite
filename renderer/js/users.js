/**
 * users.js — Administration module for user management.
 * Admin-only page.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

let state = {
  users: [],
  search: "",
  currentUser: null
};

export async function init(container, user) {
  state.currentUser = user;

  if (user.role !== 'admin') {
    container.innerHTML = `
      <div class="page-container">
        <div class="empty-state">
          <div class="empty-state__illustration">🛑</div>
          <div class="empty-state__title">Access Denied</div>
          <div class="empty-state__description">You do not have permission to view this module.</div>
        </div>
      </div>
    `;
    return;
  }
  
  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">User Accounts</h2>
          <p class="page-header__subtitle">Manage system access and privileges</p>
        </div>
        <div class="page-header__actions">
          <button id="backup-db-btn" class="btn btn--secondary">
            <i data-lucide="database"></i> Backup Database
          </button>
          <button id="add-user-btn" class="btn btn--primary">
            <i data-lucide="plus"></i> New User
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card__header" style="flex-wrap: wrap; gap: 16px;">
          <div class="search-bar">
            <i data-lucide="search" class="search-bar__icon"></i>
            <input type="text" id="user-search" class="form-control" placeholder="Search by username or name..." />
          </div>
        </div>
        <div class="card__body card__body--no-pad table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Full Name</th>
                <th>Role</th>
                <th>Linked ID</th>
                <th style="width: 100px;">Actions</th>
              </tr>
            </thead>
            <tbody id="users-tbody">
               <!-- Rendered via JS -->
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- User Modal -->
    <div id="user-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title" id="user-modal-title">Add New User</div>
          <button class="modal__close" onclick="document.getElementById('user-modal').classList.remove('modal-backdrop--visible')" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="user-form">
            <input type="hidden" id="user-id" />
            
            <div class="form-group">
              <label class="form-label form-label--required">Full Name</label>
              <input type="text" id="user-fullname" class="form-control" required placeholder="John Doe" />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Username</label>
                <input type="text" id="user-username" class="form-control mono" required placeholder="admin_john" />
              </div>
              <div class="form-group">
                <label class="form-label" id="user-password-label">Password</label>
                <input type="password" id="user-password" class="form-control" placeholder="Leave blank to keep current" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Role</label>
                <select id="user-role" class="form-control" required>
                  <option value="viewer">Viewer (Read-only)</option>
                  <option value="staff">Staff (Finance/Ops)</option>
                  <option value="lecturer">Lecturer (Academic)</option>
                  <option value="admin">Administrator (Full Access)</option>
                  <option value="student">Student (Self Access)</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Linked Student ID (Optional)</label>
                <input type="number" id="user-studentid" class="form-control" placeholder="Database ID" />
              </div>
            </div>

          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--primary" id="save-user-btn" type="button">Save User</button>
        </div>
      </div>
    </div>

    <!-- Assign Units Modal -->
    <div id="assign-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title">Assign Units to Lecturer</div>
          <button class="modal__close" onclick="document.getElementById('assign-modal').classList.remove('modal-backdrop--visible')" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="assign-form">
            <input type="hidden" id="assign-user-id" />
            <div id="assign-lecturer-name" style="font-weight: 600; margin-bottom: 12px; color: var(--primary);">Lecturer Name</div>
            
            <div class="form-group">
              <label class="form-label">Search Units</label>
              <input type="text" id="unit-assign-search" class="form-control" placeholder="Filter units..." />
            </div>

            <div id="unit-list-container" style="max-height: 300px; overflow-y: auto; border: 1px solid var(--border); border-radius: 6px; padding: 10px; background: var(--bg-faint);">
              <!-- Checkboxes rendered here -->
            </div>
          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--primary" id="save-assign-btn" type="button">Save Assignments</button>
        </div>
      </div>
    </div>
  `;

  bindEvents(container);
  await loadUsers();
}

function bindEvents(container) {
  const searchInput = container.querySelector("#user-search");
  let searchTimeout;
  searchInput.addEventListener("input", (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      state.search = e.target.value.trim().toLowerCase();
      renderTable();
    }, 300);
  });

  container.querySelector("#backup-db-btn").addEventListener("click", () => {
     api.downloadPdf(`/system/backup`, {}, `educore_backup_${new Date().toISOString().slice(0,10)}.db`)
       .catch(e => showToast(e.message, "error"));
  });

  container.querySelector("#add-user-btn").addEventListener("click", () => {
    document.getElementById("user-form").reset();
    document.getElementById("user-id").value = "";
    document.getElementById("user-password-label").classList.add("form-label--required");
    document.getElementById("user-password").required = true;
    document.getElementById("user-modal-title").textContent = "Add New User";
    document.getElementById("user-modal").classList.add("modal-backdrop--visible");
  });

  container.querySelector("#save-user-btn").addEventListener("click", async () => {
    const form = document.getElementById("user-form");
    if (!form.checkValidity()) { form.reportValidity(); return; }

    const id = document.getElementById("user-id").value;
    const payload = {
      username: document.getElementById("user-username").value.trim(),
      full_name: document.getElementById("user-fullname").value.trim(),
      role: document.getElementById("user-role").value,
      student_id: parseInt(document.getElementById("user-studentid").value) || null
    };

    const pwd = document.getElementById("user-password").value;
    if (pwd) {
      payload.password_plain = pwd;
    }

    try {
      if (id) {
        await api.put(`/users/${id}`, payload);
        showToast("User updated successfully");
      } else {
        if (!pwd) throw new Error("Password is required for new users");
        await api.post("/users/", payload);
        showToast("User created successfully");
      }
      document.getElementById("user-modal").classList.remove("modal-backdrop--visible");
      loadUsers();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  container.querySelector("#save-assign-btn").addEventListener("click", saveAssignments);
  
  const unitSearch = container.querySelector("#unit-assign-search");
  if (unitSearch) {
    unitSearch.addEventListener("input", (e) => {
      const q = e.target.value.toLowerCase();
      document.querySelectorAll(".unit-check-item").forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(q) ? "flex" : "none";
      });
    });
  }
}

async function loadUsers() {
  try {
    const tbody = document.getElementById("users-tbody");
    tbody.innerHTML = `<tr><td colspan="5" class="text-center" style="padding: 32px;"><div class="skeleton skeleton--row"></div></td></tr>`;
    const data = await api.get("/users/");
    state.users = data;
    renderTable();
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  }
}

function renderTable() {
  const tbody = document.getElementById("users-tbody");
  
  let filtered = state.users;
  if (state.search) {
     filtered = filtered.filter(u => 
       u.username.toLowerCase().includes(state.search) || 
       u.full_name.toLowerCase().includes(state.search)
     );
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="empty-state__title">No users found</div></div></td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(u => `
    <tr>
      <td class="mono font-weight: 600;">${u.username}</td>
      <td style="font-weight: 500;">${u.full_name}</td>
      <td><span class="badge badge--${u.role}">${u.role}</span></td>
      <td class="text-muted">${u.student_id ? 'Student ID #' + u.student_id : '—'}</td>
      <td>
        <div class="data-table__actions">
          ${u.role === 'lecturer' ? `<button class="btn btn--icon btn--ghost" onclick="window._assignUnits(${u.id})" title="Assign Units"><i data-lucide="book-plus"></i></button>` : ''}
          <button class="btn btn--icon btn--ghost" onclick="window._editUser(${u.id})"><i data-lucide="pencil"></i></button>
          ${u.id !== state.currentUser.id ? `<button class="btn btn--icon btn--danger-ghost" onclick="window._deleteUser(${u.id})"><i data-lucide="trash-2"></i></button>` : ''}
        </div>
      </td>
    </tr>
  `).join("");
  
  if (window.lucide) window.lucide.createIcons();
}

window._editUser = (id) => {
  const u = state.users.find(x => x.id === id);
  if(!u) return;
  document.getElementById("user-id").value = u.id;
  document.getElementById("user-username").value = u.username;
  document.getElementById("user-fullname").value = u.full_name;
  document.getElementById("user-role").value = u.role;
  document.getElementById("user-studentid").value = u.student_id || "";
  
  document.getElementById("user-password").value = "";
  document.getElementById("user-password-label").classList.remove("form-label--required");
  document.getElementById("user-password").required = false;
  
  document.getElementById("user-modal-title").textContent = "Edit User";
  document.getElementById("user-modal").classList.add("modal-backdrop--visible");
};

window._deleteUser = async (id) => {
  if(!confirm("Are you sure you want to permanently delete this user account?")) return;
  try {
     await api.delete(`/users/${id}`);
     showToast("User deleted");
     loadUsers();
  } catch(e) { showToast(e.message, "error"); }
};

window._assignUnits = async (id) => {
  const u = state.users.find(x => x.id === id);
  if(!u) return;
  
  document.getElementById("assign-user-id").value = u.id;
  document.getElementById("assign-lecturer-name").textContent = u.full_name;
  document.getElementById("unit-assign-search").value = "";
  
  const container = document.getElementById("unit-list-container");
  container.innerHTML = `<div class="skeleton skeleton--row"></div>`;
  document.getElementById("assign-modal").classList.add("modal-backdrop--visible");

  try {
    const [allUnits, assignedUnits] = await Promise.all([
      api.get("/courses/"),
      api.get(`/lecturers/${id}/courses`).catch(() => []) 
    ]);

    const assignedIds = new Set(assignedUnits.map(x => x.id));

    if (allUnits.length === 0) {
      container.innerHTML = `<div class="text-muted p-3 text-center">No units found in catalogue.</div>`;
      return;
    }

    container.innerHTML = allUnits.map(unit => `
      <label class="unit-check-item" style="display:flex; align-items:center; gap:10px; padding:8px; border-bottom:1px solid var(--border); cursor:pointer;">
        <input type="checkbox" name="unit-ids" value="${unit.id}" ${assignedIds.has(unit.id) ? 'checked' : ''} />
        <div style="font-size: 13px;">
          <div style="font-weight: 600;">${unit.code} — ${unit.title}</div>
          <div style="font-size: 11px; color: var(--text-muted);">${unit.program_name || 'General'} · Year ${unit.year_offered} S${unit.semester}</div>
        </div>
      </label>
    `).join("");

  } catch (err) {
    showToast("Error loading units: " + err.message, "error");
    container.innerHTML = `<div class="text-error p-3">Failed to load data.</div>`;
  }
};

async function saveAssignments() {
  const userId = document.getElementById("assign-user-id").value;
  const checkboxes = document.querySelectorAll('input[name="unit-ids"]:checked');
  const courseIds = Array.from(checkboxes).map(cb => parseInt(cb.value));

  const btn = document.getElementById("save-assign-btn");
  btn.disabled = true;
  btn.textContent = "Saving...";

  try {
    await api.post(`/courses/lecturer/${userId}`, { course_ids: courseIds });
    showToast("Lecturer assignments updated");
    document.getElementById("assign-modal").classList.remove("modal-backdrop--visible");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Assignments";
  }
}


