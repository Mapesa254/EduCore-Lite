/**
 * reports.js — Reporting module.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

let state = {
  currentUser: null
};

export async function init(container, user) {
  state.currentUser = user;
  
  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">Reports</h2>
          <p class="page-header__subtitle">Generate official PDF documents</p>
        </div>
      </div>

      <div class="stat-grid" style="grid-template-columns: 1fr 1fr;">
        
        <!-- Official Transcript -->
        <div class="card" style="padding: 24px;">
          <div style="display:flex; gap:16px; margin-bottom:20px;">
            <div style="width:48px; height:48px; background:var(--green-50); color:var(--green-700); border-radius:12px; display:flex; align-items:center; justify-content:center; font-size:24px;">
              <i data-lucide="award"></i>
            </div>
            <div>
              <h3 style="font-family:'DM Sans',sans-serif; font-size:16px;">Official Transcript</h3>
              <p class="text-muted" style="font-size:12px;">Complete academic history and cumulative GPA.</p>
            </div>
          </div>
          
          <div class="form-group">
             ${user.role === 'student' ? '' : `
             <label class="form-label">Select Student</label>
             <select id="rpt-transcript-student" class="form-control" style="margin-bottom:12px;"></select>
             `}
             <button class="btn btn--primary btn--block" id="btn-dl-transcript">
               <i data-lucide="download"></i> Generate Transcript
             </button>
          </div>
        </div>

        <!-- Fee Statement -->
        <div class="card" style="padding: 24px;">
          <div style="display:flex; gap:16px; margin-bottom:20px;">
            <div style="width:48px; height:48px; background:var(--green-50); color:var(--green-700); border-radius:12px; display:flex; align-items:center; justify-content:center; font-size:24px;">
              <i data-lucide="receipt"></i>
            </div>
            <div>
              <h3 style="font-family:'DM Sans',sans-serif; font-size:16px;">Fee Statement</h3>
              <p class="text-muted" style="font-size:12px;">Full billing and payment history.</p>
            </div>
          </div>
          
          <div class="form-group">
             ${user.role === 'student' ? '' : `
             <label class="form-label">Select Student</label>
             <select id="rpt-fee-student" class="form-control" style="margin-bottom:12px;"></select>
             `}
             <button class="btn btn--primary btn--block" id="btn-dl-fee">
               <i data-lucide="download"></i> Generate Statement
             </button>
          </div>
        </div>

        ${user.role === 'student' ? '' : `
        <!-- Class List -->
        <div class="card" style="padding: 24px;">
          <div style="display:flex; gap:16px; margin-bottom:20px;">
            <div style="width:48px; height:48px; background:var(--green-50); color:var(--green-700); border-radius:12px; display:flex; align-items:center; justify-content:center; font-size:24px;">
              <i data-lucide="users-round"></i>
            </div>
            <div>
              <h3 style="font-family:'DM Sans',sans-serif; font-size:16px;">Class List</h3>
              <p class="text-muted" style="font-size:12px;">Enrollments by course and semester.</p>
            </div>
          </div>
          
          <div class="form-row" style="margin-bottom:12px;">
             <div class="form-group mb-0">
               <label class="form-label">Course</label>
               <select id="rpt-class-course" class="form-control"></select>
             </div>
          </div>
          <div class="form-row" style="margin-bottom:12px;">
             <div class="form-group mb-0">
               <label class="form-label">Year</label>
               <input type="text" id="rpt-class-year" class="form-control" value="${new Date().getFullYear()}" />
             </div>
             <div class="form-group mb-0">
               <label class="form-label">Semester</label>
               <select id="rpt-class-semester" class="form-control">
                 <option value="1">1</option>
                 <option value="2">2</option>
               </select>
             </div>
          </div>

          <button class="btn btn--primary btn--block" id="btn-dl-class">
            <i data-lucide="download"></i> Generate Class List
          </button>
        </div>

        <!-- Defaulters List -->
        <div class="card" style="padding: 24px;">
          <div style="display:flex; gap:16px; margin-bottom:20px;">
            <div style="width:48px; height:48px; background:#ffebee; color:#c62828; border-radius:12px; display:flex; align-items:center; justify-content:center; font-size:24px;">
              <i data-lucide="alert-octagon"></i>
            </div>
            <div>
              <h3 style="font-family:'DM Sans',sans-serif; font-size:16px;">Fee Defaulters</h3>
              <p class="text-muted" style="font-size:12px;">Students with outstanding arrears.</p>
            </div>
          </div>
          
          <div class="form-row" style="margin-bottom:12px;">
             <div class="form-group mb-0">
               <label class="form-label">Year</label>
               <input type="text" id="rpt-def-year" class="form-control" value="${new Date().getFullYear()}" />
             </div>
             <div class="form-group mb-0">
               <label class="form-label">Semester</label>
               <select id="rpt-def-semester" class="form-control">
                 <option value="1">1</option>
                 <option value="2">2</option>
               </select>
             </div>
          </div>

          <button class="btn btn--primary btn--block" id="btn-dl-def" style="margin-top:70px;">
            <i data-lucide="download"></i> Generate Defaulters List
          </button>
        </div>
        `}
      </div>
    </div>
  `;

  bindEvents(container, user);
  if (user.role !== 'student') {
     await loadDropdowns();
  }
}

async function loadDropdowns() {
  try {
    const [students, courses] = await Promise.all([
      api.get("/students/"),
      api.get("/courses/")
    ]);
    
    const ts = document.getElementById("rpt-transcript-student");
    const fs = document.getElementById("rpt-fee-student");
    if (ts && fs) {
       const opts = students.map(s => `<option value="${s.id}">${s.reg_no} — ${s.full_name}</option>`).join("");
       ts.innerHTML = opts;
       fs.innerHTML = opts;
    }

    const cc = document.getElementById("rpt-class-course");
    if (cc) {
       const opts = courses.map(c => `<option value="${c.id}">${c.code} — ${c.title}</option>`).join("");
       cc.innerHTML = opts;
    }

  } catch(e) { }
}

function bindEvents(container, user) {
  const dt = container.querySelector("#btn-dl-transcript");
  if(dt) dt.addEventListener("click", () => {
     let sid = user.role === 'student' ? user.student_id : document.getElementById("rpt-transcript-student").value;
     if(!sid) return showToast("Select a student", "warning");
     api.downloadPdf(`/reports/transcript/${sid}`, {}, `transcript_${sid}.pdf`).catch(e => showToast(e.message, "error"));
  });

  const df = container.querySelector("#btn-dl-fee");
  if(df) df.addEventListener("click", () => {
     let sid = user.role === 'student' ? user.student_id : document.getElementById("rpt-fee-student").value;
     if(!sid) return showToast("Select a student", "warning");
     api.downloadPdf(`/reports/fee-statement/${sid}`, {}, `fee_statement_${sid}.pdf`).catch(e => showToast(e.message, "error"));
  });

  const dc = container.querySelector("#btn-dl-class");
  if(dc) dc.addEventListener("click", () => {
     const cid = document.getElementById("rpt-class-course").value;
     const y = document.getElementById("rpt-class-year").value;
     const s = document.getElementById("rpt-class-semester").value;
     api.downloadPdf(`/reports/class-list`, {course_id:cid, academic_year:y, semester:s}, `class_list.pdf`).catch(e => showToast(e.message, "error"));
  });

  const dd = container.querySelector("#btn-dl-def");
  if(dd) dd.addEventListener("click", () => {
     const y = document.getElementById("rpt-def-year").value;
     const s = document.getElementById("rpt-def-semester").value;
     api.downloadPdf(`/reports/defaulters`, {academic_year:y, semester:s}, `defaulters.pdf`).catch(e => showToast(e.message, "error"));
  });
}


