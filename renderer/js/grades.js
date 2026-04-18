/**
 * grades.js — Grades and enrollments page module.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

let state = {
  enrollments: [],
  units: [],
  students: [],
  studentFilter: "",
  unitFilter: "",
  academicYearFilter: "2024/2025",
  semesterFilter: 1,
  currentUser: null
};

export async function init(container, user) {
  state.currentUser = user;
  
  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">Grades</h2>
          <p class="page-header__subtitle">Manage student grades and performance</p>
        </div>
        <div class="page-header__actions">
          ${user.role === 'admin' || user.role === 'staff' ? `
            <button id="add-enrollment-btn" class="btn btn--ghost">
              <i data-lucide="plus"></i> Manual Enroll
            </button>
            <button id="add-grade-btn" class="btn btn--primary" style="display:none;">
              <i data-lucide="pencil"></i> Enter Grade
            </button>
          ` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card__header" style="flex-wrap: wrap; gap: 16px; background:var(--green-50);">
          <div style="display: flex; gap: 10px; width:100%; align-items:center;">
             ${user.role === 'student' ? '' : `
               <div style="flex:1;">
                <label class="form-label" style="font-size:10px;">Filter Student</label>
                <select id="grade-student-filter" class="form-control">
                  <option value="">All Students</option>
                </select>
               </div>
             `}
             <div style="flex:1;">
              <label class="form-label" style="font-size:10px;">Filter Unit</label>
              <select id="grade-unit-filter" class="form-control">
                <option value="">All Units</option>
              </select>
             </div>
             <div style="width:120px;">
              <label class="form-label" style="font-size:10px;">Academic Year</label>
              <input type="text" id="grade-year-filter" class="form-control" value="${state.academicYearFilter}" />
             </div>
             <div style="width:120px;">
              <label class="form-label" style="font-size:10px;">Semester</label>
              <select id="grade-semester-filter" class="form-control">
                <option value="">All Semesters</option>
                <option value="1" selected>Sem 1</option>
                <option value="2">Sem 2</option>
              </select>
             </div>
             <div style="padding-top:20px;">
               <button id="load-grades-btn" class="btn btn--primary">View Details</button>
             </div>
          </div>
        </div>
        
        <!-- GPA Summary (Only visible if a single student is selected) -->
        <div id="gpa-summary-card" style="display:none; padding:16px 20px; background:var(--white); border-bottom:1px solid var(--border);">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div>
              <h3 style="font-size:14px; font-weight:600; margin-bottom:4px;">Cumulative Academic Performance</h3>
              <div class="text-muted" style="font-size:12px;">Based on completed graded subjects</div>
            </div>
            <div style="display:flex; gap:24px;">
              <div style="text-align:right;">
                <div class="text-muted" style="font-size:11px; text-transform:uppercase;">Credits Earned</div>
                <div style="font-size:18px; font-weight:700;" id="gpa-summary-credits">—</div>
              </div>
              <div style="text-align:right;">
                <div class="text-muted" style="font-size:11px; text-transform:uppercase;">Current GPA</div>
                <div style="font-size:18px; font-weight:700; color:var(--green-700);" id="gpa-summary-val">—</div>
              </div>
            </div>
          </div>
        </div>

        <div class="card__body card__body--no-pad table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                ${user.role !== 'student' ? '<th>Student</th>' : ''}
                <th>Unit</th>
                <th>Year</th>
                <th>Sem</th>
                <th>CAT/30</th>
                <th>Exam/70</th>
                <th>Total</th>
                <th>Grade</th>
                <th>Pts</th>
                ${(user.role === 'admin' || user.role === 'staff') ? '<th style="width: 100px;">Actions</th>' : ''}
              </tr>
            </thead>
            <tbody id="enrollments-tbody">
               <tr><td colspan="${user.role !== 'student' ? 10 : 9}" class="text-center" style="padding: 40px; color:var(--text-muted);">Please select a student or course to view records.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    ${renderModals(user.role)}
  `;

  bindEvents(container, user.role);
  if (user.role !== 'student') {
     await loadDropdowns();
  }
  
  if (user.role === 'student') {
    state.studentFilter = user.student_id;
    await loadEnrollments();
  } else {
    await loadEnrollments(); // Auto-load for admin/staff too
  }
}

function renderModals(role) {
  if (role !== 'admin' && role !== 'staff') return '';
  return `
    <div id="enroll-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title">Manual Enrollment</div>
          <button class="modal__close" onclick="document.getElementById('enroll-modal').classList.remove('modal-backdrop--visible')" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="enroll-form">
            <div class="form-group">
              <label class="form-label form-label--required">Student</label>
              <select id="enroll-student" class="form-control" required></select>
            </div>
            <div class="form-group">
              <label class="form-label form-label--required">Unit</label>
              <select id="enroll-unit" class="form-control" required></select>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Academic Year</label>
                <input type="text" id="enroll-year" class="form-control" required value="${new Date().getFullYear()}" />
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Semester</label>
                <select id="enroll-semester" class="form-control" required>
                  <option value="1">1</option>
                  <option value="2">2</option>
                </select>
              </div>
            </div>
          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--primary" id="save-enrollment-btn" type="button">Enroll Student</button>
        </div>
      </div>
    </div>

    <div id="grade-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title">Enter Grades</div>
          <button class="modal__close" onclick="document.getElementById('grade-modal').classList.remove('modal-backdrop--visible')" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="grade-form">
            <input type="hidden" id="grade-enrollment-id" />
            <div style="background:var(--green-50); padding:12px; border-radius:6px; margin-bottom:16px;">
               <div id="grade-student-name" style="font-weight:600; font-size:14px; margin-bottom:4px;">—</div>
               <div id="grade-unit-name" class="text-muted" style="font-size:12px;">—</div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">CAT Score (out of 30)</label>
                <input type="number" id="grade-cat" class="form-control" min="0" max="30" step="0.1" />
              </div>
              <div class="form-group">
                <label class="form-label">Exam Score (out of 70)</label>
                <input type="number" id="grade-exam" class="form-control" min="0" max="70" step="0.1" />
              </div>
            </div>
          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--primary" id="save-grade-btn" type="button">Save Grades</button>
        </div>
      </div>
    </div>
  `;
}

function bindEvents(container, role) {
  const loadBtn = container.querySelector("#load-grades-btn");
  if (loadBtn) {
    loadBtn.addEventListener("click", () => {
      if (role !== 'student') {
        state.studentFilter = container.querySelector("#grade-student-filter").value;
      }
      state.unitFilter = container.querySelector("#grade-unit-filter").value;
      state.academicYearFilter = container.querySelector("#grade-year-filter").value;
      state.semesterFilter = container.querySelector("#grade-semester-filter").value;
      loadEnrollments();
    });
  }

  if (role === 'admin' || role === 'staff') {
    container.querySelector("#add-enrollment-btn").addEventListener("click", () => {
       document.getElementById("enroll-modal").classList.add("modal-backdrop--visible");
    });

    container.querySelector("#save-enrollment-btn").addEventListener("click", async () => {
       const form = document.getElementById("enroll-form");
       if (!form.checkValidity()) { form.reportValidity(); return; }
       
       const payload = {
         student_id: parseInt(document.getElementById("enroll-student").value),
         course_id: parseInt(document.getElementById("enroll-unit").value),
         academic_year: document.getElementById("enroll-year").value.trim(),
         semester: parseInt(document.getElementById("enroll-semester").value),
       };
       try {
         await api.post("/enrollments/", payload);
         showToast("Student enrolled");
         document.getElementById("enroll-modal").classList.remove("modal-backdrop--visible");
         loadEnrollments();
       } catch(e) {
         showToast(e.message, "error");
       }
    });

    container.querySelector("#save-grade-btn").addEventListener("click", async () => {
       const eId = document.getElementById("grade-enrollment-id").value;
       const cat = document.getElementById("grade-cat").value;
       const exam = document.getElementById("grade-exam").value;
       
       try {
         await api.post(`/grades/enrollment/${eId}`, {
            cat_score: cat ? parseFloat(cat) : 0,
            exam_score: exam ? parseFloat(exam) : 0
         });
         showToast("Grades saved successfully");
         document.getElementById("grade-modal").classList.remove("modal-backdrop--visible");
         loadEnrollments();
       } catch(e) {
         showToast(e.message, "error");
       }
    });
  }
}

async function loadDropdowns() {
  try {
    const [students, units] = await Promise.all([
      api.get("/students/"),
      api.get("/courses/")
    ]);
    
    state.students = students;
    state.units = units;

    const sf = document.getElementById("grade-student-filter");
    const es = document.getElementById("enroll-student");
    if (sf) {
      const opts = students.map(s => `<option value="${s.id}">${s.reg_no} — ${s.full_name}</option>`).join("");
      sf.innerHTML = `<option value="">All Students</option>${opts}`;
      if (es) es.innerHTML = opts;
    }

    const uf = document.getElementById("grade-unit-filter");
    const eu = document.getElementById("enroll-unit");
    if (uf) {
       const opts = units.map(c => `<option value="${c.id}">${c.code} — ${c.title}</option>`).join("");
       uf.innerHTML = `<option value="">All Units</option>${opts}`;
       if (eu) eu.innerHTML = opts;
    }
  } catch(e) { }
}

async function loadEnrollments() {
  try {
    const tbody = document.getElementById("enrollments-tbody");
    tbody.innerHTML = `<tr><td colspan="10" class="text-center" style="padding: 32px;"><div class="skeleton skeleton--row"></div></td></tr>`;

    let query = {};
    if (state.studentFilter) query.student_id = state.studentFilter;
    if (state.unitFilter) query.course_id = state.unitFilter;
    if (state.academicYearFilter) query.academic_year = state.academicYearFilter;
    if (state.semesterFilter) query.semester = state.semesterFilter;

    const data = await api.get("/enrollments/", query);
    state.enrollments = data;
    renderTable();
    updateGPASummary();
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  }
}

async function updateGPASummary() {
  const gpaCard = document.getElementById("gpa-summary-card");
  if (!state.studentFilter) {
    gpaCard.style.display = "none";
    return;
  }
  
  try {
     const gpa = await api.get(`/enrollments/gpa/${state.studentFilter}`);
     document.getElementById("gpa-summary-credits").textContent = gpa.total_credits || "0";
     document.getElementById("gpa-summary-val").textContent = gpa.gpa ? parseFloat(gpa.gpa).toFixed(2) : "0.00";
     gpaCard.style.display = "block";
  } catch(e) {
     gpaCard.style.display = "none";
  }
}

function renderTable() {
  const tbody = document.getElementById("enrollments-tbody");
  const { role } = state.currentUser;
  
  if (state.enrollments.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${role !== 'student' ? 10 : 9}">
      <div class="empty-state" style="padding: 40px 20px;">
        <div class="empty-state__illustration"><i data-lucide="file-x"></i></div>
        <div class="empty-state__title">No enrollments found</div>
      </div>
    </td></tr>`;
    return;
  }

  const canEdit = role === 'admin' || role === 'staff';

  tbody.innerHTML = state.enrollments.map(e => `
    <tr>
      ${role !== 'student' ? `
        <td><div style="font-weight: 500;">${e.student_name}</div>
            <div style="font-size: 11px;" class="text-muted mono">${e.reg_no}</div></td>
      ` : ''}
      <td><div style="font-weight: 500;">${e.course_title}</div>
          <div style="font-size: 11px;" class="text-muted mono">${e.course_code}</div></td>
      <td>${e.academic_year}</td>
      <td>${e.semester}</td>
      <td class="mono">${e.cat_score !== null ? Number(e.cat_score).toFixed(1) : "—"}</td>
      <td class="mono">${e.exam_score !== null ? Number(e.exam_score).toFixed(1) : "—"}</td>
      <td class="mono" style="font-weight:600;">${e.total !== null ? Number(e.total).toFixed(1) : "—"}</td>
      <td><span class="badge ${e.grade === 'E' ? 'badge--error' : (e.points !== null ? 'badge--cleared' : 'badge--viewer')}">${e.grade || "PENDING"}</span></td>
      <td class="mono">${e.points !== null ? Number(e.points).toFixed(1) : "—"}</td>
      ${canEdit ? `
        <td>
          <div class="data-table__actions">
            <button class="btn btn--sm btn--ghost" onclick="window._editGrade(${e.id})">Grade</button>
            <button class="btn btn--icon btn--danger-ghost" onclick="window._dropCourse(${e.id})"><i data-lucide="trash-2"></i></button>
          </div>
        </td>
      ` : ''}
    </tr>
  `).join("");
  
  if (window.lucide) window.lucide.createIcons();
}

window._editGrade = (eId) => {
  const e = state.enrollments.find(x => x.id === eId);
  if(!e) return;
  document.getElementById("grade-enrollment-id").value = e.id;
  document.getElementById("grade-student-name").textContent = `${e.student_name} (${e.reg_no})`;
  document.getElementById("grade-unit-name").textContent = `${e.course_code}`;
  document.getElementById("grade-cat").value = e.cat_score || "";
  document.getElementById("grade-exam").value = e.exam_score || "";
  document.getElementById("grade-modal").classList.add("modal-backdrop--visible");
};

window._dropCourse = async (eId) => {
  if(!confirm("Drop this unit? Grades will be cleared.")) return;
  try {
     await api.delete(`/enrollments/${eId}`);
     showToast("Dropped");
     loadEnrollments();
  } catch(e) { showToast(e.message, "error"); }
};


