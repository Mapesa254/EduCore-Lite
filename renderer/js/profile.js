/**
 * profile.js — My Account page.
 *
 * For students : full academic summary — GPA, credit count, enrolled units,
 *                fee balance, and quick-links to PDF downloads.
 * For staff/etc: account info + role description.
 */

import { api }       from "./api.js";
import { showToast } from "./app.js";

export async function init(container, user) {
  if (user.role === "student") {
    await renderStudentProfile(container, user);
  } else {
    renderStaffProfile(container, user);
  }
}

// ─── Avatar helper ────────────────────────────────────────────────────────────

function avatarText(name) {
  return name.split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase();
}

function roleBadgeColor(role) {
  return {
    admin:    "#1e5e1e",
    staff:    "#1a4971",
    lecturer: "#6a3d8a",
    viewer:   "#555",
    student:  "#2e6b4f",
  }[role] || "#555";
}

// ─── Student Profile ──────────────────────────────────────────────────────────

async function renderStudentProfile(container, user) {
  // Render skeleton first
  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">My Profile</h2>
          <p class="page-header__subtitle">Your academic profile, GPA, and financial summary</p>
        </div>
      </div>
      <div class="skeleton skeleton--row" style="height:180px; border-radius:10px;"></div>
      <div style="margin-top:20px; display:grid; grid-template-columns:1fr 1fr; gap:20px;">
        <div class="skeleton skeleton--row" style="height:220px; border-radius:10px;"></div>
        <div class="skeleton skeleton--row" style="height:220px; border-radius:10px;"></div>
      </div>
    </div>`;

  let gradesData = null;
  let feesData   = null;
  let studentRec = null;

  try {
    [gradesData, feesData, studentRec] = await Promise.all([
      api.get(`/students/${user.student_id}/grades`),
      api.get("/fees/", { student_id: user.student_id }),
      api.get(`/students/${user.student_id}`),
    ]);
  } catch (err) {
    showToast(`Failed to load profile data: ${err.message}`, "error");
    // fall through with nulls
  }

  const gpa    = gradesData?.gpa  || { cumulative_gpa: 0, total_credits: 0, graded_count: 0 };
  const enrs   = gradesData?.enrollments || [];
  const fees   = feesData  || [];
  const stu    = studentRec || {};

  // GPA color
  const gpaVal = gpa.cumulative_gpa;
  const gpaColor = gpaVal >= 3.5 ? "#1e5e1e"
                 : gpaVal >= 2.5 ? "#2e6b4f"
                 : gpaVal >= 1.5 ? "#b45309"
                 : "#b91c1c";

  const gpaLabel = gpaVal >= 3.5 ? "First Class"
                 : gpaVal >= 2.5 ? "Upper Second"
                 : gpaVal >= 1.5 ? "Lower Second"
                 : gpaVal >  0   ? "Pass"
                 : "No grades yet";

  // Fee summary totals
  const totalDue  = fees.reduce((s, f) => s + (f.amount_due  || 0), 0);
  const totalPaid = fees.reduce((s, f) => s + (f.amount_paid || 0), 0);
  const balance   = totalDue - totalPaid;
  const inArrears = balance > 0;

  // Semester breakdown for grade table
  const bySemester = {};
  for (const e of enrs) {
    const key = `${e.academic_year} — Sem ${e.semester}`;
    if (!bySemester[key]) bySemester[key] = [];
    bySemester[key].push(e);
  }

  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">My Profile</h2>
          <p class="page-header__subtitle">Academic profile, GPA, and financial summary</p>
        </div>
        <div class="page-header__actions">
          <button class="btn btn--ghost" id="dl-transcript-btn">
            <i data-lucide="file-text"></i> Download Transcript
          </button>
          <button class="btn btn--ghost" id="dl-fee-stmt-btn">
            <i data-lucide="receipt"></i> Fee Statement
          </button>
        </div>
      </div>

      <!-- ── Identity Banner ── -->
      <div style="display:grid; grid-template-columns:auto 1fr auto; gap:20px; align-items:center;
                  background:var(--surface); border:1px solid var(--border); border-radius:10px;
                  padding:24px 28px; margin-bottom:20px;">
        <div style="width:72px; height:72px; border-radius:50%;
                    background:${roleBadgeColor("student")}; color:#fff;
                    display:flex; align-items:center; justify-content:center;
                    font-size:28px; font-weight:700; flex-shrink:0;">
          ${avatarText(user.full_name)}
        </div>

        <div>
          <div style="font-size:20px; font-weight:700; color:var(--text-primary);">
            ${user.full_name}
          </div>
          <div class="mono" style="font-size:13px; color:var(--text-muted); margin-top:2px;">
            ${stu.reg_no || user.username}
          </div>
          <div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:8px;">
            <span class="badge badge--active">${stu.status || "active"}</span>
            <span style="font-size:12px; color:var(--text-muted);">
              ${stu.program_name || "Course not set"} &middot; Year ${stu.year_of_study || "—"}
            </span>
          </div>
        </div>

        <!-- GPA Dial -->
        <div style="text-align:center; padding:0 8px;">
          <div style="font-size:38px; font-weight:800; color:${gpaColor}; line-height:1;">
            ${gpaVal.toFixed(2)}
          </div>
          <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">/ 4.00 GPA</div>
          <div style="font-size:12px; font-weight:600; color:${gpaColor}; margin-top:4px;">
            ${gpaLabel}
          </div>
        </div>
      </div>

      <!-- ── Stat Cards ── -->
      <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:16px; margin-bottom:20px;">
        ${statCard("Total Credits", gpa.total_credits, "ph-graduation-cap", "#1e5e1e")}
        ${statCard("Units Graded", gpa.graded_count, "ph-check-circle", "#2e6b4f")}
        ${statCard("Fee Balance", `KES ${balance.toLocaleString(undefined,{minimumFractionDigits:2})}`,
                   "ph-currency-dollar", inArrears ? "#b91c1c" : "#1e5e1e")}
        ${statCard("Total Paid", `KES ${totalPaid.toLocaleString(undefined,{minimumFractionDigits:2})}`,
                   "ph-coins", "#2e6b4f")}
      </div>

      <!-- ── Two-column lower section ── -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px; align-items:start;">

        <!-- Personal Details -->
        <div class="card">
          <div class="card__header">
            <div class="card__title"><i data-lucide="user"></i> Personal Details</div>
          </div>
          <div class="card__body">
            ${detailRow("Registration No.", stu.reg_no || "—", true)}
            ${detailRow("Full Name", stu.full_name || user.full_name)}
            ${detailRow("Gender", stu.gender || "—")}
            ${detailRow("Date of Birth", stu.dob || "—")}
            ${detailRow("Phone", stu.phone || "—", true)}
            ${detailRow("Email", stu.email || "—")}
            ${detailRow("Course", stu.program_name || "—")}
            ${detailRow("Year of Study", `Year ${stu.year_of_study || "—"}`)}
          </div>
        </div>

        <!-- Fee Summary -->
        <div class="card">
          <div class="card__header">
            <div class="card__title"><i data-lucide="banknote"></i> Fee Account Summary</div>
          </div>
          <div class="card__body card__body--no-pad">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th class="text-right">Due (KES)</th>
                  <th class="text-right">Paid (KES)</th>
                  <th class="text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                ${fees.length === 0
                  ? `<tr><td colspan="4" class="text-center text-muted" style="padding:24px;">No fee records found</td></tr>`
                  : fees.map(f => `
                    <tr>
                      <td>${f.academic_year} S${f.semester}</td>
                      <td class="text-right mono">${Number(f.amount_due).toLocaleString()}</td>
                      <td class="text-right mono text-success">${Number(f.amount_paid).toLocaleString()}</td>
                      <td class="text-right mono ${f.balance > 0 ? "text-error" : ""}" style="font-weight:600;">
                        ${Number(f.balance).toLocaleString()}
                      </td>
                    </tr>`).join("")}
              </tbody>
              ${fees.length > 0 ? `
              <tfoot>
                <tr style="background:var(--green-50); font-weight:700; border-top:2px solid var(--border);">
                  <td>TOTAL</td>
                  <td class="text-right mono">${totalDue.toLocaleString()}</td>
                  <td class="text-right mono text-success">${totalPaid.toLocaleString()}</td>
                  <td class="text-right mono ${inArrears ? "text-error" : "text-success"}">
                    ${balance.toLocaleString()}
                  </td>
                </tr>
              </tfoot>` : ""}
            </table>
          </div>
        </div>
      </div>

      <!-- ── Academic Record (full history) ── -->
      <div class="card" style="margin-top:20px;">
        <div class="card__header">
          <div class="card__title"><i data-lucide="book-open"></i> Academic Record</div>
          <div style="font-size:12px; color:var(--text-muted);">
            ${enrs.length} enrollment(s) across ${Object.keys(bySemester).length} semester(s)
          </div>
        </div>
        <div class="card__body card__body--no-pad">
          ${Object.keys(bySemester).length === 0
            ? `<div class="empty-state" style="padding:32px;">
                <div class="empty-state__illustration">📚</div>
                <div class="empty-state__title">No enrollment records found</div>
               </div>`
            : Object.entries(bySemester).map(([label, courses]) => `
              <div style="padding:10px 20px 4px; font-size:11px; font-weight:700;
                          color:var(--green-700); text-transform:uppercase; letter-spacing:.06em;
                          background:var(--green-50); border-bottom:1px solid var(--border);">
                ${label}
              </div>
              <table class="data-table" style="margin:0;">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Unit Title</th>
                    <th class="text-center">Credits</th>
                    <th class="text-center">CAT /30</th>
                    <th class="text-center">Exam /70</th>
                    <th class="text-center">Total</th>
                    <th class="text-center">Grade</th>
                    <th class="text-center">GPA Pts</th>
                  </tr>
                </thead>
                <tbody>
                  ${courses.map(c => {
                    const hasgr = c.grade !== null;
                    const gc = !hasgr ? "badge--viewer"
                             : c.grade === "A" ? "badge--cleared"
                             : c.grade === "E" ? "badge--error"
                             : "badge--active";
                    return `<tr>
                      <td class="mono" style="font-size:12px;">${c.code}</td>
                      <td>${c.title}</td>
                      <td class="text-center">${c.credits}</td>
                      <td class="mono text-center">${c.cat_score  != null ? Number(c.cat_score).toFixed(1)  : "—"}</td>
                      <td class="mono text-center">${c.exam_score != null ? Number(c.exam_score).toFixed(1) : "—"}</td>
                      <td class="mono text-center" style="font-weight:600;">
                        ${c.total != null ? Number(c.total).toFixed(1) : "—"}
                      </td>
                      <td class="text-center">
                        <span class="badge ${gc}">${c.grade || "PENDING"}</span>
                      </td>
                      <td class="mono text-center">${c.points != null ? Number(c.points).toFixed(1) : "—"}</td>
                    </tr>`;
                  }).join("")}
                </tbody>
              </table>`).join("")
          }
        </div>
        ${gpa.graded_count > 0 ? `
        <div style="padding:14px 20px; background:var(--green-50); border-top:2px solid var(--border);
                    display:flex; justify-content:flex-end; gap:32px;">
          <div style="text-align:center;">
            <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase;">Total Credits Earned</div>
            <div style="font-size:22px; font-weight:700; color:var(--text-primary);">${gpa.total_credits}</div>
          </div>
          <div style="text-align:center;">
            <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase;">Quality Points</div>
            <div style="font-size:22px; font-weight:700; color:var(--text-primary);">${gpa.quality_points?.toFixed(1)}</div>
          </div>
          <div style="text-align:center; padding:0 16px; border-left:2px solid var(--border);">
            <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase;">Cumulative GPA</div>
            <div style="font-size:28px; font-weight:800; color:${gpaColor};">${gpaVal.toFixed(2)} <span style="font-size:14px; color:var(--text-muted);">/ 4.00</span></div>
          </div>
        </div>` : ""}
      </div>
    </div>
  `;

  // Bind PDF download buttons
  document.getElementById("dl-transcript-btn")?.addEventListener("click", async () => {
    try {
      showToast("Generating transcript…", "success", 1500);
      const blob = await api.download(`/reports/transcript/${user.student_id}`);
      triggerDownload(blob, `transcript_${stu.reg_no || user.student_id}.pdf`);
    } catch (e) { showToast(`Error: ${e.message}`, "error"); }
  });

  document.getElementById("dl-fee-stmt-btn")?.addEventListener("click", async () => {
    try {
      showToast("Generating fee statement…", "success", 1500);
      const blob = await api.download(`/reports/fee-statement/${user.student_id}`);
      triggerDownload(blob, `fee_statement_${stu.reg_no || user.student_id}.pdf`);
    } catch (e) { showToast(`Error: ${e.message}`, "error"); }
  });
}

function statCard(label, value, icon, color) {
  return `
    <div class="card" style="padding:20px;">
      <div style="display:flex; align-items:center; gap:12px;">
        <div style="width:40px; height:40px; border-radius:8px; background:${color}1a;
                    display:flex; align-items:center; justify-content:center; color:${color}; flex-shrink:0;">
          <i class="ph ${icon}" style="font-size:20px;"></i>
        </div>
        <div>
          <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase; letter-spacing:.06em;">
            ${label}
          </div>
          <div style="font-size:20px; font-weight:700; color:${color}; line-height:1.2; margin-top:2px;">
            ${value}
          </div>
        </div>
      </div>
    </div>`;
}

function detailRow(label, value, mono = false) {
  return `
    <div style="display:flex; justify-content:space-between; padding:10px 0;
                border-bottom:1px solid var(--border); font-size:13px;">
      <span style="color:var(--text-muted); font-size:11px; text-transform:uppercase;">${label}</span>
      <span ${mono ? 'class="mono"' : ""} style="font-weight:500;">${value}</span>
    </div>`;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement("a");
  a.href     = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─── Staff / Lecturer / Admin Profile ────────────────────────────────────────

function renderStaffProfile(container, user) {
  const ROLE_INFO = {
    admin:    { label: "System Administrator", desc: "Full CRUD on all records, user account management, and database export.", icon: "ph-shield-star", color: "#1e5e1e" },
    staff:    { label: "Finance Officer",       desc: "Manages student billing, fee records, and payment processing.", icon: "ph-currency-dollar", color: "#1a4971" },
    lecturer: { label: "Lecturer",              desc: "Manages grades for assigned course units only.", icon: "ph-chalkboard-teacher", color: "#6a3d8a" },
    viewer:   { label: "Audit Supervisor",      desc: "Read-only access across all records and reports.", icon: "ph-eye", color: "#555" },
  };
  const info = ROLE_INFO[user.role] || { label: user.role, desc: "", icon: "ph-user", color: "#555" };

  container.innerHTML = `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2 class="page-header__title">My Account</h2>
          <p class="page-header__subtitle">Your account information and system access level</p>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:320px 1fr; gap:24px; align-items:start;">
        <!-- Identity card -->
        <div class="card" style="text-align:center; padding:32px 24px;">
          <div style="width:80px; height:80px; border-radius:50%;
                      background:${info.color}; color:#fff;
                      display:flex; align-items:center; justify-content:center;
                      font-size:32px; font-weight:700; margin:0 auto 16px;">
            ${avatarText(user.full_name)}
          </div>
          <h3 style="font-size:18px; margin-bottom:4px;">${user.full_name}</h3>
          <span class="badge" style="background:${info.color}1a; color:${info.color}; margin-bottom:24px; display:inline-block;">
            ${info.label}
          </span>
          <div style="border-top:1px solid var(--border); padding-top:24px; text-align:left;">
            ${detailRow("Username", user.username, true)}
            ${detailRow("User ID", `#${user.id}`, true)}
            ${detailRow("Session", "Active", false)}
          </div>
        </div>

        <!-- Role details -->
        <div class="card">
          <div class="card__header">
            <div class="card__title">
              <i class="ph ${info.icon}"></i> Role & Access Level
            </div>
          </div>
          <div class="card__body">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-bottom:24px;">
              ${detailRow("Full Name", user.full_name)}
              ${detailRow("System Role", info.label)}
            </div>

            <div style="padding:20px; background:${info.color}0d; border:1px solid ${info.color}33;
                        border-radius:8px; display:flex; gap:14px; align-items:flex-start;">
              <div style="background:${info.color}; color:#fff; width:32px; height:32px;
                          border-radius:6px; display:flex; align-items:center;
                          justify-content:center; flex-shrink:0;">
                <i class="ph ${info.icon}" style="font-size:16px;"></i>
              </div>
              <div>
                <h4 style="font-size:14px; margin-bottom:4px; color:${info.color};">${info.label}</h4>
                <p style="font-size:13px; color:var(--text-secondary); line-height:1.5;">${info.desc}</p>
              </div>
            </div>

            <div style="margin-top:32px; padding-top:24px; border-top:1px solid var(--border);">
              <h4 style="font-size:14px; margin-bottom:16px;">Security</h4>
              <button class="btn btn--ghost"
                      onclick="alert('Contact the system administrator to change your password.')">
                <i data-lucide="key"></i> Change Password
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}


