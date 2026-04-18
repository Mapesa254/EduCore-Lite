/**
 * courses.js — Courses page module.
 * Handled CRUD for courses.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

let state = {
  units: [],
  courses: [],
  search: "",
  courseFilter: "",
  currentUser: null
};

export async function init(container, user) {
  state.currentUser = user;
  
  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">Unit Management</h2>
          <p class="page-header__subtitle">Manage subject units and student rosters</p>
        </div>
        <div class="page-header__actions">
          ${user.role === 'admin' ? `
            <button id="add-unit-btn" class="btn btn--primary">
              <i data-lucide="plus"></i> New Unit
            </button>
          ` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card__header" style="flex-wrap: wrap; gap: 16px;">
          <div class="search-bar">
            <i data-lucide="search" class="search-bar__icon"></i>
            <input type="text" id="course-search" class="form-control" placeholder="Search by course code or title..." />
          </div>
          <div style="display: flex; gap: 10px;">
            <select id="course-filter" class="form-control" style="width: 200px;">
              <option value="">All Courses</option>
              <!-- Populated via JS -->
            </select>
          </div>
        </div>
        <div class="card__body card__body--no-pad table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Unit Title</th>
                <th>Credits</th>
                <th>Course</th>
                <th>Year</th>
                <th>Sem</th>
                <th style="width: 140px;">Actions</th>
              </tr>
            </thead>
            <tbody id="courses-tbody">
               <!-- Rendered via JS -->
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Unit Modal -->
    <div id="unit-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title" id="unit-modal-title">Add New Unit</div>
          <button class="modal__close" id="unit-modal-close" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="unit-form">
            <input type="hidden" id="unit-id" />
            
            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Unit Code</label>
                <input type="text" id="unit-code" class="form-control mono" required placeholder="e.g. CSC 101" />
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Credits</label>
                <input type="number" id="unit-credits" class="form-control" required min="1" max="10" value="3" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label form-label--required">Unit Title</label>
              <input type="text" id="unit-title" class="form-control" required placeholder="Introduction to Programming" />
            </div>

            <div class="form-group">
              <label class="form-label">Target Course (Optional)</label>
              <select id="unit-course" class="form-control">
                <option value="">General (All Courses)</option>
                <!-- Populated via JS -->
              </select>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Year Offered</label>
                <select id="unit-year" class="form-control" required>
                  <option value="1">Year 1</option>
                  <option value="2">Year 2</option>
                  <option value="3">Year 3</option>
                  <option value="4">Year 4</option>
                  <option value="5">Year 5</option>
                  <option value="6">Year 6</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Semester</label>
                <select id="unit-semester" class="form-control" required>
                  <option value="1">Semester 1</option>
                  <option value="2">Semester 2</option>
                </select>
              </div>
            </div>

          </form>
        </div>
        <div class="modal__footer">
          <button id="unit-modal-cancel" class="btn btn--ghost" type="button">Cancel</button>
          <button id="unit-modal-save" class="btn btn--primary" type="button">Save Unit</button>
        </div>
      </div>
    </div>

    <!-- Batch Enroll Modal -->
    <div id="batch-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title">Batch Enrollment</div>
          <button class="modal__close" onclick="document.getElementById('batch-modal').classList.remove('modal-backdrop--visible')" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="batch-form">
            <input type="hidden" id="batch-unit-id" />
            <div class="form-group">
               <label class="form-label">Enrolling into:</label>
               <div id="batch-unit-name" style="font-weight: 600; color: var(--primary);">Unit Name</div>
            </div>
            
            <div class="form-group">
              <label class="form-label form-label--required">Source Course (Major)</label>
              <select id="batch-course-id" class="form-control" required>
                <!-- Populated via JS -->
              </select>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Academic Year</label>
                <input type="text" id="batch-year" class="form-control mono" required value="2025/2026" />
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Semester</label>
                <select id="batch-semester" class="form-control" required>
                  <option value="1">Sem 1</option>
                  <option value="2">Sem 2</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label form-label--required">Student Year of Study</label>
              <select id="batch-stu-year" class="form-control" required>
                <option value="1">Year 1 Students</option>
                <option value="2">Year 2 Students</option>
                <option value="3">Year 3 Students</option>
                <option value="4">Year 4 Students</option>
              </select>
            </div>
            
            <p style="font-size: 12px; color: var(--text-muted); margin-top: 12px;">
              This will automatically enroll all <strong>Active</strong> students from the selected Course into this Unit for the specified term.
            </p>
          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--primary" id="batch-save-btn" type="button">Process Enrollment</button>
        </div>
      </div>
    </div>
  `;

  bindEvents(container);
  await loadCourses();
  await loadUnits();
}

function bindEvents(container) {
  // Filters
  const searchInput = container.querySelector("#course-search");
  let searchTimeout;
  searchInput.addEventListener("input", (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      state.search = e.target.value.trim();
      loadUnits();
    }, 300);
  });

  const courseFilter = container.querySelector("#course-filter");
  courseFilter.addEventListener("change", (e) => {
    state.courseFilter = e.target.value;
    loadUnits();
  });

  // Modal actions
  const addBtn = container.querySelector("#add-unit-btn");
  if (addBtn) addBtn.addEventListener("click", () => showModal());

  const closeBtn = container.querySelector("#unit-modal-close");
  const cancelBtn = container.querySelector("#unit-modal-cancel");
  if (closeBtn) closeBtn.addEventListener("click", hideModal);
  if (cancelBtn) cancelBtn.addEventListener("click", hideModal);

  const saveBtn = container.querySelector("#unit-modal-save");
  if (saveBtn) saveBtn.addEventListener("click", saveUnit);
  
  const batchSaveBtn = container.querySelector("#batch-save-btn");
  if (batchSaveBtn) batchSaveBtn.addEventListener("click", saveBatchEnrollment);
}

async function loadCourses() {
  try {
    const data = await api.get("/programs/");
    state.courses = data;
    
    const filterSelect = document.getElementById("course-filter");
    const modalSelect = document.getElementById("unit-course");
    const batchSelect = document.getElementById("batch-course-id");
    
    const options = state.courses.map(p => `<option value="${p.id}">${p.name}</option>`);
    if (filterSelect) filterSelect.innerHTML = `<option value="">All Courses</option>${options.join("")}`;
    if (modalSelect) modalSelect.innerHTML = `<option value="">General (All Courses)</option>${options.join("")}`;
    if (batchSelect) batchSelect.innerHTML = options.join("");
  } catch (err) {
    showToast("Failed to load course list", "error");
  }
}

async function loadUnits() {
  try {
    const tbody = document.getElementById("courses-tbody");
    tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding: 32px;"><div class="skeleton skeleton--row"></div></td></tr>`;

    let query = {};
    if (state.search) query.search = state.search;
    if (state.courseFilter) query.program_id = state.courseFilter;

    const data = await api.get("/courses/", query);
    state.units = data;
    renderTable();
  } catch (err) {
    showToast(`Error loading units: ${err.message}`, "error");
    document.getElementById("courses-tbody").innerHTML = `
      <tr><td colspan="7" class="text-center text-error">Failed to load data</td></tr>
    `;
  }
}

function renderTable() {
  const tbody = document.getElementById("courses-tbody");
  
  if (state.units.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7">
          <div class="empty-state" style="padding: 40px 20px;">
            <div class="empty-state__illustration">🔍</div>
            <div class="empty-state__title">No units found</div>
            <div class="empty-state__description">Try adjusting your filters or search query.</div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  const { role } = state.currentUser;
  const isAdmin = role === 'admin';

  tbody.innerHTML = state.units.map(c => `
    <tr>
      <td class="mono font-weight: 600;">${c.code}</td>
      <td style="font-weight: 500;">${c.title}</td>
      <td>${c.credits}</td>
      <td>${c.program_name || "General"}</td>
      <td>Year ${c.year_offered}</td>
      <td>Sem ${c.semester}</td>
      <td>
        <div class="data-table__actions">
          ${isAdmin ? `
            <button class="btn btn--icon btn--ghost" onclick="window._batchEnroll(${c.id})" title="Batch Enroll"><i data-lucide="user-plus"></i></button>
            <button class="btn btn--icon btn--ghost" onclick="window._editUnit(${c.id})" title="Edit"><i data-lucide="pencil"></i></button>
            <button class="btn btn--icon btn--danger-ghost" onclick="window._deleteUnit(${c.id})" title="Delete"><i data-lucide="trash-2"></i></button>
          ` : '<span class="text-muted" style="font-size: 11px;">View Only</span>'}
        </div>
      </td>
    </tr>
  `).join("");
  if (window.lucide) window.lucide.createIcons();
}

function showModal(unit = null) {
  const form = document.getElementById("unit-form");
  const title = document.getElementById("unit-modal-title");
  
  form.reset();
  
  if (unit) {
    title.textContent = "Edit Unit";
    document.getElementById("unit-id").value = unit.id;
    document.getElementById("unit-code").value = unit.code;
    document.getElementById("unit-title").value = unit.title;
    document.getElementById("unit-credits").value = unit.credits;
    document.getElementById("unit-course").value = unit.program_id || "";
    document.getElementById("unit-year").value = unit.year_offered;
    document.getElementById("unit-semester").value = unit.semester;
  } else {
    title.textContent = "Add New Unit";
    document.getElementById("unit-id").value = "";
    document.getElementById("unit-credits").value = 3;
    document.getElementById("unit-year").value = 1;
    document.getElementById("unit-semester").value = 1;
  }
  
  document.getElementById("unit-modal").classList.add("modal-backdrop--visible");
}

function hideModal() {
  document.getElementById("unit-modal").classList.remove("modal-backdrop--visible");
}

async function saveUnit() {
  const form = document.getElementById("unit-form");
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const id = document.getElementById("unit-id").value;
  const isUpdate = id !== "";

  const payload = {
    code: document.getElementById("unit-code").value.trim(),
    title: document.getElementById("unit-title").value.trim(),
    credits: parseInt(document.getElementById("unit-credits").value) || 3,
    program_id: parseInt(document.getElementById("unit-course").value) || null,
    year_offered: parseInt(document.getElementById("unit-year").value) || 1,
    semester: parseInt(document.getElementById("unit-semester").value) || 1
  };

  const btn = document.getElementById("unit-modal-save");
  btn.disabled = true;
  btn.textContent = "Saving...";

  try {
    if (isUpdate) {
      await api.put(`/courses/${id}`, payload);
      showToast("Unit updated successfully");
    } else {
      await api.post("/courses/", payload);
      showToast("Unit created successfully");
    }
    hideModal();
    loadUnits();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Unit";
  }
}

// Global hooks for inline onclick handlers
window._batchEnroll = (unitId) => {
  const unit = state.units.find(x => x.id === unitId);
  if(!unit) return;
  
  document.getElementById("batch-unit-id").value = unit.id;
  document.getElementById("batch-unit-name").textContent = `${unit.code} — ${unit.title}`;
  document.getElementById("batch-stu-year").value = unit.year_offered;
  
  if (unit.program_id) {
    document.getElementById("batch-course-id").value = unit.program_id;
  }

  document.getElementById("batch-modal").classList.add("modal-backdrop--visible");
};

async function saveBatchEnrollment() {
  const form = document.getElementById("batch-form");
  if (!form.checkValidity()) { form.reportValidity(); return; }

  const btn = document.getElementById("batch-save-btn");
  btn.disabled = true;
  btn.textContent = "Processing...";

  const payload = {
    unit_id: parseInt(document.getElementById("batch-unit-id").value),
    course_id: parseInt(document.getElementById("batch-course-id").value),
    academic_year: document.getElementById("batch-year").value.trim(),
    semester: parseInt(document.getElementById("batch-semester").value),
    year_of_study: parseInt(document.getElementById("batch-stu-year").value)
  };

  try {
    const res = await api.post("/enrollments/batch", payload);
    showToast(res.message);
    document.getElementById("batch-modal").classList.remove("modal-backdrop--visible");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Process Enrollment";
  }
}

window._editUnit = (id) => {
  const unit = state.units.find(c => c.id === id);
  if (unit) showModal(unit);
};

window._deleteUnit = async (id) => {
  if (!confirm("Are you sure you want to delete this unit? Enrollments and grades associated with it will also be deleted.")) return;
  
  try {
    await api.delete(`/courses/${id}`);
    showToast("Unit deleted");
    loadUnits();
  } catch (err) {
    showToast(err.message, "error");
  }
};


