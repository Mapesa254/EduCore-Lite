/**
 * students.js — Student management module.
 * Handled CRUD for students.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

let state = {
  students: [],
  courses: [],
  search: "",
  statusFilter: "",
  currentUser: null
};

export async function init(container, user) {
  state.currentUser = user;
  
  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">Student Management</h2>
          <p class="page-header__subtitle">Manage student records and enrollments</p>
        </div>
        <div class="page-header__actions">
          ${user.role === 'admin' || user.role === 'staff' ? `
            <button id="add-student-btn" class="btn btn--primary">
              <i data-lucide="plus"></i> New Student
            </button>
          ` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card__header" style="flex-wrap: wrap; gap: 16px;">
          <div class="search-bar">
            <i data-lucide="search" class="search-bar__icon"></i>
            <input type="text" id="student-search" class="form-control" placeholder="Search by name, reg no, or email..." />
          </div>
          <div style="display: flex; gap: 10px;">
            <select id="student-status-filter" class="form-control" style="width: 140px;">
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="deferred">Deferred</option>
              <option value="graduated">Graduated</option>
            </select>
          </div>
        </div>
        <div class="card__body card__body--no-pad table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Reg No.</th>
                <th>Student Name</th>
                <th>Course</th>
                <th>Year</th>
                <th>Status</th>
                <th style="width: 100px;">Actions</th>
              </tr>
            </thead>
            <tbody id="students-tbody">
               <!-- Rendered via JS -->
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Student Modal -->
    <div id="student-modal" class="modal-backdrop">
      <div class="modal modal--wide">
        <div class="modal__header">
          <div class="modal__title" id="student-modal-title">Add New Student</div>
          <button class="modal__close" id="student-modal-close" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="student-form">
            <input type="hidden" id="student-id" />
            
            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Registration No.</label>
                <input type="text" id="student-reg-no" class="form-control mono" required placeholder="e.g. CS/2023/001" />
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Full Name</label>
                <input type="text" id="student-name" class="form-control" required placeholder="Doe, John" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Email</label>
                <input type="email" id="student-email" class="form-control" placeholder="john.doe@example.com" />
              </div>
              <div class="form-group">
                <label class="form-label">Phone</label>
                <input type="text" id="student-phone" class="form-control mono" placeholder="0712345678" />
              </div>
            </div>

            <div class="form-row form-row--3">
              <div class="form-group">
                <label class="form-label">Gender</label>
                <select id="student-gender" class="form-control">
                  <option value="">Select...</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Date of Birth</label>
                <input type="date" id="student-dob" class="form-control text-muted" />
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Status</label>
                <select id="student-status" class="form-control" required>
                  <option value="active">Active</option>
                  <option value="deferred">Deferred</option>
                  <option value="graduated">Graduated</option>
                </select>
              </div>
            </div>

            <hr style="border: 0; border-top: 1px solid var(--border); margin: 16px 0;" />

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Course</label>
                <select id="student-program" class="form-control">
                  <option value="">None</option>
                  <!-- Populated via JS -->
                </select>
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Year of Study</label>
                <select id="student-year" class="form-control" required>
                  <option value="1">Year 1</option>
                  <option value="2">Year 2</option>
                  <option value="3">Year 3</option>
                  <option value="4">Year 4</option>
                  <option value="5">Year 5</option>
                  <option value="6">Year 6</option>
                </select>
              </div>
            </div>

          </form>
        </div>
        <div class="modal__footer">
          <button id="student-modal-cancel" class="btn btn--ghost" type="button">Cancel</button>
          <button id="student-modal-save" class="btn btn--primary" type="button">Save Student</button>
        </div>
      </div>
    </div>
  `;

  bindEvents(container);
  await loadCourses();
  await loadStudents();
}

function bindEvents(container) {
  // Filters
  const searchInput = container.querySelector("#student-search");
  let searchTimeout;
  searchInput.addEventListener("input", (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      state.search = e.target.value.trim();
      loadStudents();
    }, 300);
  });

  const statusFilter = container.querySelector("#student-status-filter");
  statusFilter.addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    loadStudents();
  });

  // Modal actions
  const addBtn = container.querySelector("#add-student-btn");
  if (addBtn) addBtn.addEventListener("click", () => showModal());

  const closeBtn = container.querySelector("#student-modal-close");
  const cancelBtn = container.querySelector("#student-modal-cancel");
  if (closeBtn) closeBtn.addEventListener("click", hideModal);
  if (cancelBtn) cancelBtn.addEventListener("click", hideModal);

  const saveBtn = container.querySelector("#student-modal-save");
  if (saveBtn) saveBtn.addEventListener("click", saveStudent);
}

async function loadCourses() {
  try {
    const data = await api.get("/programs/");
    state.courses = data;
    
    const select = document.getElementById("student-program");
    if (!select) return;
    
    const options = state.courses.map(p => `<option value="${p.id}">${p.name}</option>`);
    select.innerHTML = `<option value="">None</option>${options.join("")}`;
  } catch (err) {
    showToast("Failed to load courses", "error");
  }
}

async function loadStudents() {
  try {
    const tbody = document.getElementById("students-tbody");
    tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding: 32px;"><div class="skeleton skeleton--row"></div></td></tr>`;

    let query = {};
    if (state.search) query.search = state.search;
    if (state.statusFilter) query.status = state.statusFilter;

    const data = await api.get("/students/", query);
    state.students = data;
    renderTable();
  } catch (err) {
    showToast(`Error loading students: ${err.message}`, "error");
    document.getElementById("students-tbody").innerHTML = `
      <tr><td colspan="6" class="text-center text-error">Failed to load data</td></tr>
    `;
  }
}

function renderTable() {
  const tbody = document.getElementById("students-tbody");
  
  if (state.students.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6">
          <div class="empty-state" style="padding: 40px 20px;">
            <div class="empty-state__illustration"><i data-lucide="search"></i></div>
            <div class="empty-state__title">No students found</div>
            <div class="empty-state__description">Try adjusting your filters or search query.</div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  const { role } = state.currentUser;
  const canEdit = role === 'admin' || role === 'staff';
  const canDelete = role === 'admin' || role === 'staff';

  tbody.innerHTML = state.students.map(s => `
    <tr>
      <td class="mono">${s.reg_no}</td>
      <td>
        <div style="font-weight: 500;">${s.full_name}</div>
        <div style="font-size: 11px; color: var(--text-muted);">${s.email || "No email"}</div>
      </td>
      <td>${s.program_name || "—"}</td>
      <td>Year ${s.year_of_study}</td>
      <td>
        <span class="badge badge--${s.status}">${s.status}</span>
      </td>
      <td>
        <div class="data-table__actions">
          ${canEdit ? `<button class="btn btn--icon btn--ghost" onclick="window._editStudent(${s.id})" title="Edit"><i data-lucide="pencil"></i></button>` : ''}
          ${canDelete ? `<button class="btn btn--icon btn--danger-ghost" onclick="window._deleteStudent(${s.id})" title="Delete"><i data-lucide="trash-2"></i></button>` : ''}
          ${!canEdit && !canDelete ? `<span class="text-muted" style="font-size: 11px;">View Only</span>` : ''}
        </div>
      </td>
    </tr>
  `).join("");
  
  if (window.lucide) window.lucide.createIcons();
}

function showModal(student = null) {
  const form = document.getElementById("student-form");
  const title = document.getElementById("student-modal-title");
  
  form.reset();
  
  if (student) {
    title.textContent = "Edit Student";
    document.getElementById("student-id").value = student.id;
    document.getElementById("student-reg-no").value = student.reg_no;
    document.getElementById("student-name").value = student.full_name;
    document.getElementById("student-email").value = student.email || "";
    document.getElementById("student-phone").value = student.phone || "";
    document.getElementById("student-gender").value = student.gender || "";
    document.getElementById("student-dob").value = student.dob || "";
    document.getElementById("student-status").value = student.status || "active";
    document.getElementById("student-program").value = student.program_id || "";
    document.getElementById("student-year").value = student.year_of_study || "1";
  } else {
    title.textContent = "Add New Student";
    document.getElementById("student-id").value = "";
    document.getElementById("student-status").value = "active";
    document.getElementById("student-year").value = "1";
  }
  
  document.getElementById("student-modal").classList.add("modal-backdrop--visible");
}

function hideModal() {
  document.getElementById("student-modal").classList.remove("modal-backdrop--visible");
}

async function saveStudent() {
  const form = document.getElementById("student-form");
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const id = document.getElementById("student-id").value;
  const isSetup = id !== "";

  const payload = {
    reg_no: document.getElementById("student-reg-no").value.trim(),
    full_name: document.getElementById("student-name").value.trim(),
    email: document.getElementById("student-email").value.trim() || null,
    phone: document.getElementById("student-phone").value.trim() || null,
    gender: document.getElementById("student-gender").value || null,
    dob: document.getElementById("student-dob").value || null,
    status: document.getElementById("student-status").value,
    program_id: parseInt(document.getElementById("student-program").value) || null,
    year_of_study: parseInt(document.getElementById("student-year").value) || 1,
  };

  const btn = document.getElementById("student-modal-save");
  btn.disabled = true;
  btn.textContent = "Saving...";

  try {
    if (isSetup) {
      await api.put(`/students/${id}`, payload);
      showToast("Student updated successfully");
    } else {
      await api.post("/students/", payload);
      showToast("Student created successfully");
    }
    hideModal();
    loadStudents();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Student";
  }
}

// Global hooks for inline onclick handlers
window._editStudent = (id) => {
  const student = state.students.find(s => s.id === id);
  if (student) showModal(student);
};

window._deleteStudent = async (id) => {
  if (!confirm("Are you sure you want to delete this student? All related records (fees, grades, enrollments) will be permanently deleted.")) return;
  
  try {
    await api.delete(`/students/${id}`);
    showToast("Student deleted");
    loadStudents();
  } catch (err) {
    showToast(err.message, "error");
  }
};


