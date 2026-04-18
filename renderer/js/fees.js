/**
 * fees.js — Fee management module.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

let state = {
  fees: [],
  students: [],
  studentFilter: "",
  yearFilter: "2024/2025",
  semesterFilter: 1,
  arrearsFilter: "",
  currentUser: null
};

export async function init(container, user) {
  state.currentUser = user;
  
  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">Fee Management</h2>
          <p class="page-header__subtitle">Manage billing, payments, and balances</p>
        </div>
        <div class="page-header__actions">
          ${user.role === 'admin' || user.role === 'staff' ? `
            <button id="add-fee-btn" class="btn btn--primary">
              <i data-lucide="plus"></i> Bill Student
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
                <select id="fee-student-filter" class="form-control">
                  <option value="">All Students</option>
                </select>
               </div>
             `}
             <div style="width:120px;">
              <label class="form-label" style="font-size:10px;">Academic Year</label>
              <input type="text" id="fee-year-filter" class="form-control" value="${state.yearFilter}" />
             </div>
             <div style="width:120px;">
              <label class="form-label" style="font-size:10px;">Semester</label>
              <select id="fee-semester-filter" class="form-control">
                <option value="">All Semesters</option>
                <option value="1" selected>Sem 1</option>
                <option value="2">Sem 2</option>
              </select>
             </div>
             <div style="width:140px;">
              <label class="form-label" style="font-size:10px;">Status</label>
              <select id="fee-arrears-filter" class="form-control">
                <option value="">All</option>
                <option value="true">In Arrears</option>
                <option value="false">Cleared</option>
              </select>
             </div>
             <div style="padding-top:20px;">
               <button id="load-fees-btn" class="btn btn--primary">Search Bills</button>
             </div>
          </div>
        </div>

        <div class="card__body card__body--no-pad table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                ${user.role !== 'student' ? '<th>Student</th>' : ''}
                <th>Period</th>
                <th class="text-right">Amount Due</th>
                <th class="text-right">Paid</th>
                <th class="text-right">Balance</th>
                <th>Status</th>
                ${(user.role === 'admin' || user.role === 'staff') ? '<th style="width: 120px;">Actions</th>' : ''}
              </tr>
            </thead>
            <tbody id="fees-tbody">
               <tr><td colspan="${user.role !== 'student' ? 7 : 6}" class="text-center" style="padding: 40px; color:var(--text-muted);">Please select a student to view records.</td></tr>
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
  }
  await loadFees();
}

function renderModals(role) {
  if (role !== 'admin' && role !== 'staff') return '';
  return `
    <div id="bill-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title">Create Bill (Fee Due)</div>
          <button class="modal__close" onclick="document.getElementById('bill-modal').classList.remove('modal-backdrop--visible')" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="bill-form">
            <div class="form-group">
              <label class="form-label form-label--required">Student</label>
              <select id="bill-student" class="form-control" required></select>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Academic Year</label>
                <input type="text" id="bill-year" class="form-control" required value="${new Date().getFullYear()}" />
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Semester</label>
                <select id="bill-semester" class="form-control" required>
                  <option value="1">1</option>
                  <option value="2">2</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label form-label--required">Amount Due (KES)</label>
              <input type="number" id="bill-amount" class="form-control" required min="0" step="0.01" />
            </div>
          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--primary" id="save-bill-btn" type="button">Save Bill</button>
        </div>
      </div>
    </div>

    <div id="pay-modal" class="modal-backdrop">
      <div class="modal">
        <div class="modal__header">
          <div class="modal__title">Record Payment</div>
          <button class="modal__close" onclick="document.getElementById('pay-modal').classList.remove('modal-backdrop--visible')" type="button">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal__body">
          <form id="pay-form">
            <input type="hidden" id="pay-fee-id" />
            
            <div style="background:var(--green-50); padding:12px; border-radius:6px; margin-bottom:16px;">
               <div id="pay-student-name" style="font-weight:600; font-size:14px; margin-bottom:4px;">—</div>
               <div id="pay-balance" class="text-error" style="font-size:12px; font-weight:600;">—</div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Payment Amount (KES)</label>
                <input type="number" id="pay-amount" class="form-control" required min="1" step="0.01" />
              </div>
              <div class="form-group">
                <label class="form-label form-label--required">Date</label>
                <input type="date" id="pay-date" class="form-control" required value="${new Date().toISOString().split('T')[0]}" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label form-label--required">Method</label>
                <select id="pay-method" class="form-control" required>
                  <option value="M-Pesa">M-Pesa</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Reference No.</label>
                <input type="text" id="pay-ref" class="form-control mono" placeholder="e.g. QXA123456" />
              </div>
            </div>
          </form>
        </div>
        <div class="modal__footer">
          <button class="btn btn--primary" id="save-pay-btn" type="button">Record Payment</button>
        </div>
      </div>
    </div>
  `;
}

function bindEvents(container, role) {
  const loadBtn = container.querySelector("#load-fees-btn");
  if (loadBtn) {
    loadBtn.addEventListener("click", () => {
      if (role !== 'student') {
        state.studentFilter = container.querySelector("#fee-student-filter").value;
      }
      state.yearFilter = container.querySelector("#fee-year-filter").value;
      state.semesterFilter = container.querySelector("#fee-semester-filter").value;
      state.arrearsFilter = container.querySelector("#fee-arrears-filter").value;
      loadFees();
    });
  }

  if (role === 'admin' || role === 'staff') {
    container.querySelector("#add-fee-btn").addEventListener("click", () => {
       document.getElementById("bill-modal").classList.add("modal-backdrop--visible");
    });

    container.querySelector("#save-bill-btn").addEventListener("click", async () => {
       const form = document.getElementById("bill-form");
       if (!form.checkValidity()) { form.reportValidity(); return; }
       
       const payload = {
         student_id: parseInt(document.getElementById("bill-student").value),
         academic_year: document.getElementById("bill-year").value.trim(),
         semester: parseInt(document.getElementById("bill-semester").value),
         amount_due: parseFloat(document.getElementById("bill-amount").value),
       };
       try {
         await api.post("/fees/", payload);
         showToast("Bill created");
         document.getElementById("bill-modal").classList.remove("modal-backdrop--visible");
         loadFees();
       } catch(e) {
         showToast(e.message, "error");
       }
    });

    container.querySelector("#save-pay-btn").addEventListener("click", async () => {
       const form = document.getElementById("pay-form");
       if (!form.checkValidity()) { form.reportValidity(); return; }
       
       const payload = {
         fee_id: parseInt(document.getElementById("pay-fee-id").value),
         amount: parseFloat(document.getElementById("pay-amount").value),
         payment_date: document.getElementById("pay-date").value,
         method: document.getElementById("pay-method").value,
         reference_no: document.getElementById("pay-ref").value.trim()
       };
       
       try {
         await api.post("/payments/", payload);
         showToast("Payment recorded successfully");
         document.getElementById("pay-modal").classList.remove("modal-backdrop--visible");
         loadFees();
       } catch(e) {
         showToast(e.message, "error");
       }
    });
  }
}

async function loadDropdowns() {
  try {
    const students = await api.get("/students/");
    state.students = students;

    const sf = document.getElementById("fee-student-filter");
    const bs = document.getElementById("bill-student");
    if (sf) {
      const opts = students.map(s => `<option value="${s.id}">${s.reg_no} — ${s.full_name}</option>`).join("");
      sf.innerHTML = `<option value="">All Students</option>${opts}`;
      if (bs) bs.innerHTML = opts;
    }
  } catch(e) { }
}

async function loadFees() {
  try {
    const tbody = document.getElementById("fees-tbody");
    tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding: 32px;"><div class="skeleton skeleton--row"></div></td></tr>`;

    let query = {};
    if (state.studentFilter) query.student_id = state.studentFilter;
    if (state.yearFilter) query.academic_year = state.yearFilter;
    if (state.semesterFilter) query.semester = state.semesterFilter;
    if (state.arrearsFilter) query.has_arrears = state.arrearsFilter;

    const data = await api.get("/fees/", query);
    state.fees = data;
    renderTable();
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  }
}

function renderTable() {
  const tbody = document.getElementById("fees-tbody");
  const { role } = state.currentUser;
  
  if (state.fees.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${role !== 'student' ? 7 : 6}">
      <div class="empty-state" style="padding: 40px 20px;">
        <div class="empty-state__illustration"><i data-lucide="coins"></i></div>
        <div class="empty-state__title">No bills found</div>
      </div>
    </td></tr>`;
    return;
  }

  const canEdit = role === 'admin' || role === 'staff';

  tbody.innerHTML = state.fees.map(f => {
    const isArrears = f.balance > 0;
    return `
    <tr>
      ${role !== 'student' ? `
        <td><div style="font-weight: 500;">${f.student_name}</div>
            <div style="font-size: 11px;" class="text-muted mono">${f.reg_no}</div></td>
      ` : ''}
      <td><div style="font-weight: 500;">${f.academic_year}</div>
          <div style="font-size: 11px;" class="text-muted">Sem ${f.semester}</div></td>
      
      <td class="text-right mono">${Number(f.amount_due).toLocaleString()}</td>
      <td class="text-right mono text-success">${Number(f.amount_paid).toLocaleString()}</td>
      <td class="text-right mono ${isArrears ? 'text-error' : ''}" style="font-weight:600;">${Number(f.balance).toLocaleString()}</td>
      
      <td><span class="badge ${isArrears ? 'badge--error' : 'badge--cleared'}">${isArrears ? 'ARREARS' : 'CLEARED'}</span></td>
      
      ${canEdit ? `
        <td>
          <div class="data-table__actions">
            <button class="btn btn--sm btn--ghost" onclick="window._payFee(${f.id})">Pay</button>
            <button class="btn btn--icon btn--danger-ghost" onclick="window._deleteFee(${f.id})"><i data-lucide="trash-2"></i></button>
          </div>
        </td>
      ` : ''}
    </tr>
  `}).join("");
  
  if (window.lucide) window.lucide.createIcons();
}

window._payFee = (id) => {
  const f = state.fees.find(x => x.id === id);
  if(!f) return;
  document.getElementById("pay-fee-id").value = f.id;
  document.getElementById("pay-student-name").textContent = `${f.student_name} (${f.reg_no})`;
  document.getElementById("pay-balance").textContent = `Balance: KES ${Number(f.balance).toLocaleString()}`;
  document.getElementById("pay-amount").max = f.balance;
  document.getElementById("pay-amount").value = f.balance;
  document.getElementById("pay-modal").classList.add("modal-backdrop--visible");
};

window._deleteFee = async (id) => {
  if(!confirm("Delete this bill? All payments will be erased.")) return;
  try {
     await api.delete(`/fees/${id}`);
     showToast("Bill deleted");
     loadFees();
  } catch(e) { showToast(e.message, "error"); }
};


