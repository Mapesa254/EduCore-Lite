/**
 * lecturer.js — Grade management module for lecturers.
 *
 * Lecturers see only the courses they are assigned to teach.
 * Selecting a course loads the full student roster for that unit,
 * showing current grades and allowing inline grade entry.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

let state = {
  units:       [],             // lecturer's assigned units
  enrollments: [],             // loaded for selected unit
  selectedUnit: null,
  yearFilter: "2024/2025",
  semFilter:  1,
  currentUser: null,
};

export async function init(container, user) {
  state.currentUser = user;

  if (user.role !== "lecturer") {
    container.innerHTML = `
      <div class="page-container">
        <div class="empty-state">
          <div class="empty-state__illustration">🛑</div>
          <div class="empty-state__title">Access Denied</div>
          <div class="empty-state__description">This page is for lecturers only.</div>
        </div>
      </div>`;
    return;
  }

  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">My Teaching Units</h2>
          <p class="page-header__subtitle">Select a unit to view the student roster and enter grades</p>
        </div>
      </div>

      <!-- Course selector strip -->
      <div class="card" style="margin-bottom: 16px;">
        <div class="card__header" style="flex-wrap:wrap; gap:12px;">
          <div style="flex:1; min-width:200px;">
            <label class="form-label" style="font-size:10px;">LECTURER UNIT</label>
            <select id="lect-unit-sel" class="form-control">
              <option value="">— Select a unit —</option>
            </select>
          </div>
          <div style="width:130px;">
            <label class="form-label" style="font-size:10px;">ACADEMIC YEAR</label>
            <input type="text" id="lect-year" class="form-control"
                   value="${state.yearFilter}" placeholder="e.g. 2024/2025" />
          </div>
          <div style="width:110px;">
            <label class="form-label" style="font-size:10px;">SEMESTER</label>
            <select id="lect-sem" class="form-control">
              <option value="1" selected>Semester 1</option>
              <option value="2">Semester 2</option>
            </select>
          </div>
          <div style="padding-top:20px;">
            <button id="lect-load-btn" class="btn btn--primary">
              <i data-lucide="search"></i> Load Roster
            </button>
          </div>
        </div>
      </div>

      <!-- Unit info banner (hidden until unit selected) -->
      <div id="lect-unit-info" style="display:none; margin-bottom:16px;
           padding:14px 20px; background:var(--green-50); border:1px solid var(--border);
           border-radius:8px; justify-content:space-between; align-items:center;">
        <div>
          <div style="font-weight:600; font-size:15px;" id="lect-unit-title">—</div>
          <div style="font-size:12px; color:var(--text-muted); margin-top:2px;" id="lect-unit-meta">—</div>
        </div>
        <div>
          <button id="lect-enroll-btn" class="btn btn--primary btn--sm">
            <i data-lucide="user-plus"></i> Enroll Student
          </button>
        </div>
      </div>

      <!-- Roster table -->
      <div class="card">
        <div class="card__body card__body--no-pad table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Reg No.</th>
                <th>Student Name</th>
                <th style="width:90px;" class="text-center">CAT /30</th>
                <th style="width:90px;" class="text-center">Exam /70</th>
                <th style="width:80px;" class="text-center">Total</th>
                <th style="width:70px;" class="text-center">Grade</th>
                <th style="width:70px;" class="text-center">GPA Pts</th>
                <th style="width:80px;">Action</th>
              </tr>
            </thead>
            <tbody id="lect-tbody">
              <tr>
                <td colspan="8">
                  <div class="empty-state" style="padding:48px 20px;">
                    <div class="empty-state__illustration">📖</div>
                    <div class="empty-state__title">Select a unit above to view the roster</div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div id="lect-table-footer" style="display:none; padding:12px 20px; background:var(--surface);
             border-top:1px solid var(--border); font-size:12px; color:var(--text-muted);">
          <span id="lect-total-count"></span>
          &nbsp;·&nbsp;Class Average: <strong id="lect-avg"></strong>
        </div>
      </div>
    </div>

    <!-- Enroll Modal -->
    <div id="enroll-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title">Enroll Student to Unit</div>
          <button class="modal__close" id="enroll-modal-close" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="enroll-form">
            <div class="form-group">
              <label class="form-label form-label--required">Select Student</label>
              <select id="enroll-student-sel" class="form-control" required>
                 <option value="">Loading students...</option>
              </select>
            </div>
            <div class="text-muted" style="font-size:13px; margin-top:10px;">
              Enrolling into <strong id="em-unit">—</strong> for <strong id="em-term">—</strong>
            </div>
          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--ghost" id="enroll-modal-cancel" type="button">Cancel</button>
          <button class="btn btn--primary" id="enroll-modal-save" type="button">Enroll</button>
        </div>
      </div>
    </div>

    <!-- Grade Entry Modal -->
    <div id="grade-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title">Enter / Edit Grade</div>
          <button class="modal__close" id="grade-modal-close" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <div style="background:var(--green-50); padding:12px 16px; border-radius:6px; margin-bottom:18px;">
            <div id="gm-student" style="font-weight:600; font-size:14px;"></div>
            <div id="gm-unit"  style="font-size:12px; color:var(--text-muted); margin-top:2px;"></div>
          </div>
          <form id="grade-form">
            <input type="hidden" id="gm-enrollment-id" />
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">CAT Score
                  <span style="color:var(--text-muted); font-size:11px;">(0 – 30)</span>
                </label>
                <input type="number" id="gm-cat"  class="form-control mono"
                       min="0" max="30" step="0.5" placeholder="0.0" />
              </div>
              <div class="form-group">
                <label class="form-label">Exam Score
                  <span style="color:var(--text-muted); font-size:11px;">(0 – 70)</span>
                </label>
                <input type="number" id="gm-exam" class="form-control mono"
                       min="0" max="70" step="0.5" placeholder="0.0" />
              </div>
            </div>
            <div id="gm-preview" style="display:none; margin-top:8px; padding:10px 14px;
                 background:var(--surface); border:1px solid var(--border); border-radius:6px;
                 font-size:13px;">
              Preview: Total <strong id="gm-total">—</strong>
              → Grade <strong id="gm-grade">—</strong>
              (GPA <strong id="gm-pts">—</strong>)
            </div>
          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--ghost" id="grade-modal-cancel" type="button">Cancel</button>
          <button class="btn btn--primary" id="grade-modal-save" type="button">
            <i data-lucide="check"></i> Save Grade
          </button>
        </div>
      </div>
    </div>
  `;

  await loadAssignedUnits(container);
  bindEvents(container);
}

// ─── Load lecturer's assigned courses ────────────────────────────────────────

async function loadAssignedUnits(container) {
  try {
    const units = await api.get("/courses/my-assignments");
    state.units  = units;
    const sel = container.querySelector("#lect-unit-sel");
    if (units.length === 0) {
      sel.innerHTML = `<option value="">No units assigned to your account</option>`;
      return;
    }
    sel.innerHTML = `<option value="">— Select a unit —</option>` +
      units.map(c => `
        <option value="${c.id}">
          ${c.code} — ${c.title} (Yr ${c.year_offered}, Sem ${c.semester})
        </option>
      `).join("");
  } catch (err) {
    showToast(`Failed to load your units: ${err.message}`, "error");
  }
}

// ─── Events ───────────────────────────────────────────────────────────────────

function bindEvents(container) {
  container.querySelector("#lect-load-btn").addEventListener("click", () => {
    const cid = parseInt(container.querySelector("#lect-unit-sel").value);
    if (!cid) { showToast("Please select a unit first", "warning"); return; }
    state.selectedUnit = state.units.find(c => c.id === cid) || null;
    state.yearFilter = container.querySelector("#lect-year").value.trim();
    state.semFilter  = parseInt(container.querySelector("#lect-sem").value);
    loadRoster();
  });

  // Grade modal
  const modalClose  = document.getElementById("grade-modal-close");
  const modalCancel = document.getElementById("grade-modal-cancel");
  const modalSave   = document.getElementById("grade-modal-save");

  [modalClose, modalCancel].forEach(btn =>
    btn.addEventListener("click", hideGradeModal)
  );

  // Live preview computation
  ["gm-cat", "gm-exam"].forEach(id => {
    document.getElementById(id).addEventListener("input", updatePreview);
  });

  modalSave.addEventListener("click", saveGrade);

  // Enroll modal
  const enrollBtn    = document.getElementById("lect-enroll-btn");
  const enrollClose  = document.getElementById("enroll-modal-close");
  const enrollCancel = document.getElementById("enroll-modal-cancel");
  const enrollSave   = document.getElementById("enroll-modal-save");

  enrollBtn.addEventListener("click", showEnrollModal);
  [enrollClose, enrollCancel].forEach(btn => btn.addEventListener("click", hideEnrollModal));
  enrollSave.addEventListener("click", saveEnrollment);
}

// ─── Roster loading ───────────────────────────────────────────────────────────

async function loadRoster() {
  const tbody = document.getElementById("lect-tbody");
  tbody.innerHTML = `<tr><td colspan="8" style="padding:32px;" class="text-center">
    <div class="skeleton skeleton--row"></div></td></tr>`;

  const info = document.getElementById("lect-unit-info");
  if (state.selectedUnit) {
    document.getElementById("lect-unit-title").textContent =
      `${state.selectedUnit.code} — ${state.selectedUnit.title}`;
    document.getElementById("lect-unit-meta").textContent =
      `Year ${state.selectedUnit.year_offered} · Semester ${state.selectedUnit.semester} · ${state.selectedUnit.credits} Credits · ${state.selectedUnit.program_name || "General"}`;
    info.style.display = "flex";
  }

  try {
    const data = await api.get("/enrollments/", {
      course_id:     state.selectedUnit.id,
      academic_year: state.yearFilter,
      semester:      state.semFilter,
    });
    state.enrollments = data;
    renderRoster();
  } catch (err) {
    showToast(`Error loading roster: ${err.message}`, "error");
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-error" style="padding:32px;">
      Failed to load roster</td></tr>`;
  }
}

function renderRoster() {
  const tbody  = document.getElementById("lect-tbody");
  const footer = document.getElementById("lect-table-footer");

  if (state.enrollments.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8">
      <div class="empty-state" style="padding:40px 20px;">
        <div class="empty-state__illustration">📋</div>
        <div class="empty-state__title">No students enrolled</div>
        <div class="empty-state__description">
          No students are enrolled in this unit for ${state.yearFilter} Semester ${state.semFilter}.
        </div>
      </div></td></tr>`;
    footer.style.display = "none";
    return;
  }

  const graded = state.enrollments.filter(e => e.total !== null);
  const avg    = graded.length
    ? (graded.reduce((s, e) => s + e.total, 0) / graded.length).toFixed(1)
    : "—";

  tbody.innerHTML = state.enrollments.map(e => {
    const hasGrade = e.grade !== null;
    const badgeCls = !hasGrade
      ? "badge--viewer"
      : e.grade === "E" ? "badge--error" : "badge--cleared";

    return `
      <tr>
        <td class="mono" style="font-size:12px;">${e.reg_no}</td>
        <td style="font-weight:500;">${e.student_name}</td>
        <td class="mono text-center">${e.cat_score  !== null ? Number(e.cat_score).toFixed(1) : "—"}</td>
        <td class="mono text-center">${e.exam_score !== null ? Number(e.exam_score).toFixed(1) : "—"}</td>
        <td class="mono text-center" style="font-weight:600;">
          ${e.total !== null ? Number(e.total).toFixed(1) : "—"}
        </td>
        <td class="text-center">
          <span class="badge ${badgeCls}">${e.grade || "PENDING"}</span>
        </td>
        <td class="mono text-center">${e.points !== null ? Number(e.points).toFixed(1) : "—"}</td>
        <td>
          <button class="btn btn--sm btn--ghost"
                  onclick="window._lectEditGrade(${e.id})">
            ${hasGrade ? "Edit" : "Enter"}
          </button>
        </td>
      </tr>`;
  }).join("");

  document.getElementById("lect-total-count").textContent =
    `${state.enrollments.length} students · ${graded.length} graded`;
  document.getElementById("lect-avg").textContent = avg;
  footer.style.display = "block";
  
  if (window.lucide) window.lucide.createIcons();
}

// ─── Grade modal ─────────────────────────────────────────────────────────────

function showGradeModal(enrollment) {
  document.getElementById("gm-enrollment-id").value = enrollment.id;
  document.getElementById("gm-student").textContent  =
    `${enrollment.student_name} (${enrollment.reg_no})`;
  document.getElementById("gm-unit").textContent   =
    `${enrollment.course_code} — ${enrollment.course_title}`;
  document.getElementById("gm-cat").value  = enrollment.cat_score ?? "";
  document.getElementById("gm-exam").value = enrollment.exam_score ?? "";
  updatePreview();
  document.getElementById("grade-modal").classList.add("modal-backdrop--visible");
}

function hideGradeModal() {
  document.getElementById("grade-modal").classList.remove("modal-backdrop--visible");
}

function gradeLabel(total) {
  if (total >= 70) return ["A", 4.0];
  if (total >= 60) return ["B", 3.0];
  if (total >= 50) return ["C", 2.0];
  if (total >= 40) return ["D", 1.0];
  return ["E", 0.0];
}

function updatePreview() {
  const cat  = parseFloat(document.getElementById("gm-cat").value)  || 0;
  const exam = parseFloat(document.getElementById("gm-exam").value) || 0;
  const total = +(cat + exam).toFixed(1);
  const [letter, pts] = gradeLabel(total);
  const preview = document.getElementById("gm-preview");
  preview.style.display = (cat > 0 || exam > 0) ? "block" : "none";
  document.getElementById("gm-total").textContent = total;
  document.getElementById("gm-grade").textContent = letter;
  document.getElementById("gm-pts").textContent   = pts.toFixed(1);
}

async function saveGrade() {
  const eId  = document.getElementById("gm-enrollment-id").value;
  const cat  = parseFloat(document.getElementById("gm-cat").value)  || 0;
  const exam = parseFloat(document.getElementById("gm-exam").value) || 0;

  const btn = document.getElementById("grade-modal-save");
  btn.disabled = true;
  btn.textContent = "Saving…";

  try {
    await api.post(`/grades/enrollment/${eId}`, { cat_score: cat, exam_score: exam });
    showToast("Grade saved");
    hideGradeModal();
    loadRoster();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<i data-lucide="check"></i> Save Grade`;
    if (window.lucide) window.lucide.createIcons();
  }
}

// ─── Enroll modal ────────────────────────────────────────────────────────────

async function showEnrollModal() {
  if (!state.selectedUnit) return;
  document.getElementById("em-unit").textContent = state.selectedUnit.code;
  document.getElementById("em-term").textContent = `${state.yearFilter} (Sem ${state.semFilter})`;
  document.getElementById("enroll-modal").classList.add("modal-backdrop--visible");
  
  try {
    const students = await api.get("/students/");
    const sel = document.getElementById("enroll-student-sel");
    sel.innerHTML = `<option value="">— Select a student —</option>` + 
      students.map(s => `<option value="${s.id}">${s.reg_no} — ${s.full_name}</option>`).join("");
  } catch (err) {
    showToast("Failed to load students list", "error");
  }
}

function hideEnrollModal() {
  document.getElementById("enroll-modal").classList.remove("modal-backdrop--visible");
}

async function saveEnrollment() {
  const form = document.getElementById("enroll-form");
  if (!form.checkValidity()) { form.reportValidity(); return; }
  
  const studentId = parseInt(document.getElementById("enroll-student-sel").value);
  const btn = document.getElementById("enroll-modal-save");
  btn.disabled = true;
  btn.textContent = "Enrolling...";

  try {
    await api.post("/enrollments/", {
      student_id: studentId,
      course_id: state.selectedUnit.id,
      academic_year: state.yearFilter,
      semester: state.semFilter
    });
    showToast("Student enrolled successfully");
    hideEnrollModal();
    loadRoster(); // Refresh the list
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Enroll";
  }
}

// ─── Global hook for inline onclick ──────────────────────────────────────────
window._lectEditGrade = (enrollmentId) => {
  const e = state.enrollments.find(x => x.id === enrollmentId);
  if (e) showGradeModal(e);
};


