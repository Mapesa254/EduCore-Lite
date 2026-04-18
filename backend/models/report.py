"""
models/report.py — ReportLab PDF generation for all report types.
Each function returns a BytesIO buffer ready to stream.
"""

import io
import logging
from datetime import date
from typing import Optional

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
)

from database import get_connection

logger = logging.getLogger(__name__)

# ─── Color constants ─────────────────────────────────────────────────────────
GREEN_DARK  = colors.HexColor("#1e5e1e")
GREEN_MID   = colors.HexColor("#3a8a3a")
GREEN_LIGHT = colors.HexColor("#c8e6c8")
WHITE       = colors.white
GREY_TEXT   = colors.HexColor("#555555")


def _base_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle("EduCoreTitle",  fontSize=18, textColor=GREEN_DARK,  spaceAfter=4,  alignment=TA_CENTER, fontName="Helvetica-Bold"))
    styles.add(ParagraphStyle("EduCoreSub",    fontSize=11, textColor=GREY_TEXT,   spaceAfter=12, alignment=TA_CENTER))
    styles.add(ParagraphStyle("EduCoreLabel",  fontSize=9,  textColor=GREEN_DARK,  leading=14,    fontName="Helvetica-Bold"))
    styles.add(ParagraphStyle("EduCoreBody",   fontSize=9,  textColor=colors.black, leading=14))
    styles.add(ParagraphStyle("EduCoreSmall",  fontSize=7,  textColor=GREY_TEXT,   alignment=TA_CENTER))
    return styles


def _table_style_base() -> TableStyle:
    return TableStyle([
        ("BACKGROUND",   (0, 0), (-1, 0),  GREEN_DARK),
        ("TEXTCOLOR",    (0, 0), (-1, 0),  WHITE),
        ("FONTNAME",     (0, 0), (-1, 0),  "Helvetica-Bold"),
        ("FONTSIZE",     (0, 0), (-1, 0),  9),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, GREEN_LIGHT]),
        ("FONTSIZE",     (0, 1), (-1, -1), 8),
        ("GRID",         (0, 0), (-1, -1), 0.5, colors.HexColor("#c0d8c0")),
        ("VALIGN",       (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING",   (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 4),
    ])


def _doc_header(styles, title: str, subtitle: str) -> list:
    today = date.today().strftime("%d %B %Y")
    return [
        Paragraph("EduCore Lite — College Management System", styles["EduCoreSub"]),
        Paragraph(title, styles["EduCoreTitle"]),
        Paragraph(subtitle, styles["EduCoreSub"]),
        Paragraph(f"Generated: {today}", styles["EduCoreSmall"]),
        Spacer(1, 0.4 * cm),
    ]


def _row_to_dict(row) -> dict:
    return dict(row) if row else {}


# ─── Transcript ───────────────────────────────────────────────────────────────

def generate_transcript(student_id: int) -> io.BytesIO:
    """Academic transcript for one student."""
    conn = get_connection()
    try:
        student = _row_to_dict(conn.execute(
            """SELECT s.*, p.name AS program_name
               FROM students s LEFT JOIN programs p ON p.id = s.program_id
               WHERE s.id=?""", (student_id,)
        ).fetchone())

        enrollments = conn.execute(
            """SELECT e.academic_year, e.semester, c.code, c.title, c.credits,
                      g.cat_score, g.exam_score, g.total, g.grade, g.points
               FROM enrollments e
               JOIN courses c ON c.id = e.course_id
               LEFT JOIN grades g ON g.enrollment_id = e.id
               WHERE e.student_id=?
               ORDER BY e.academic_year, e.semester, c.code""",
            (student_id,),
        ).fetchall()

        gpa_row = _row_to_dict(conn.execute(
            """SELECT SUM(c.credits*g.points)/SUM(c.credits) AS gpa, SUM(c.credits) AS credits
               FROM enrollments e
               JOIN courses c ON c.id=e.course_id
               JOIN grades g ON g.enrollment_id=e.id
               WHERE e.student_id=? AND g.points IS NOT NULL""", (student_id,)
        ).fetchone())
    finally:
        conn.close()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, rightMargin=2*cm, leftMargin=2*cm,
                             topMargin=2*cm, bottomMargin=2*cm)
    styles = _base_styles()
    story = _doc_header(styles, "STUDENT TRANSCRIPT",
                         f"{student.get('full_name','')}  |  {student.get('reg_no','')}")

    # Student info block
    info = [
        ["Programme:", student.get("program_name", "—"), "Year of Study:", str(student.get("year_of_study", "—"))],
        ["Status:", student.get("status", "—").capitalize(), "Email:", student.get("email", "—")],
    ]
    info_table = Table(info, colWidths=[3*cm, 6*cm, 3*cm, 5*cm])
    info_table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("TEXTCOLOR", (0, 0), (0, -1), GREEN_DARK),
        ("TEXTCOLOR", (2, 0), (2, -1), GREEN_DARK),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    story.append(info_table)
    story.append(Spacer(1, 0.5*cm))

    # Grades table
    headers = ["Year", "Sem", "Code", "Course Title", "Credits", "CAT/30", "Exam/70", "Total", "Grade", "Points"]
    rows = [headers]
    for r in enrollments:
        rows.append([
            r["academic_year"], str(r["semester"]), r["code"], r["title"],
            str(r["credits"]),
            f"{r['cat_score']:.1f}" if r["cat_score"] is not None else "—",
            f"{r['exam_score']:.1f}" if r["exam_score"] is not None else "—",
            f"{r['total']:.1f}" if r["total"] is not None else "—",
            r["grade"] or "—",
            f"{r['points']:.1f}" if r["points"] is not None else "—",
        ])

    col_w = [1.8*cm, 1.1*cm, 2*cm, 5.2*cm, 1.5*cm, 1.4*cm, 1.6*cm, 1.4*cm, 1.3*cm, 1.4*cm]
    grade_table = Table(rows, colWidths=col_w, repeatRows=1)
    grade_table.setStyle(_table_style_base())
    story.append(grade_table)
    story.append(Spacer(1, 0.5*cm))

    # GPA summary
    gpa = gpa_row.get("gpa") or 0.0
    credits = gpa_row.get("credits") or 0
    summary_data = [
        ["Cumulative GPA", f"{gpa:.2f} / 4.00", "Total Credits Earned", str(credits)]
    ]
    summary = Table(summary_data, colWidths=[4*cm, 4*cm, 4*cm, 4*cm])
    summary.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), GREEN_LIGHT),
        ("FONTNAME", (0, 0), (0, 0), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("GRID", (0, 0), (-1, -1), 0.5, GREEN_MID),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(summary)
    doc.build(story)
    buf.seek(0)
    return buf


# ─── Class List ───────────────────────────────────────────────────────────────

def generate_class_list(
    course_id: int,
    academic_year: str,
    semester: int,
) -> io.BytesIO:
    conn = get_connection()
    try:
        course = _row_to_dict(conn.execute(
            "SELECT c.*, p.name AS program_name FROM courses c LEFT JOIN programs p ON p.id=c.program_id WHERE c.id=?",
            (course_id,)
        ).fetchone())
        rows = conn.execute(
            """SELECT s.reg_no, s.full_name, s.gender, s.phone,
                      g.cat_score, g.exam_score, g.total, g.grade, g.points
               FROM enrollments e
               JOIN students s ON s.id=e.student_id
               LEFT JOIN grades g ON g.enrollment_id=e.id
               WHERE e.course_id=? AND e.academic_year=? AND e.semester=?
               ORDER BY s.full_name""",
            (course_id, academic_year, semester)
        ).fetchall()
    finally:
        conn.close()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, rightMargin=2*cm, leftMargin=2*cm,
                             topMargin=2*cm, bottomMargin=2*cm)
    styles = _base_styles()
    story = _doc_header(styles, "CLASS LIST",
                         f"{course.get('code','')} — {course.get('title','')}  |  {academic_year} Sem {semester}")

    headers = ["#", "Reg No", "Full Name", "Gender", "CAT/30", "Exam/70", "Total", "Grade"]
    table_rows = [headers]
    for i, r in enumerate(rows, 1):
        table_rows.append([
            str(i), r["reg_no"], r["full_name"], r["gender"] or "—",
            f"{r['cat_score']:.1f}" if r["cat_score"] is not None else "—",
            f"{r['exam_score']:.1f}" if r["exam_score"] is not None else "—",
            f"{r['total']:.1f}" if r["total"] is not None else "—",
            r["grade"] or "—",
        ])

    col_w = [0.8*cm, 2.5*cm, 5.5*cm, 1.8*cm, 1.8*cm, 1.8*cm, 1.8*cm, 1.8*cm]
    t = Table(table_rows, colWidths=col_w, repeatRows=1)
    t.setStyle(_table_style_base())
    story.append(t)
    doc.build(story)
    buf.seek(0)
    return buf


# ─── Fee Statement ────────────────────────────────────────────────────────────

def generate_fee_statement(student_id: int) -> io.BytesIO:
    conn = get_connection()
    try:
        student = _row_to_dict(conn.execute(
            "SELECT s.*, p.name AS program_name FROM students s LEFT JOIN programs p ON p.id=s.program_id WHERE s.id=?",
            (student_id,)
        ).fetchone())
        fees = conn.execute(
            "SELECT * FROM fees WHERE student_id=? ORDER BY academic_year DESC, semester DESC",
            (student_id,)
        ).fetchall()
        payments = conn.execute(
            """SELECT pay.*, f.academic_year, f.semester
               FROM payments pay JOIN fees f ON f.id=pay.fee_id
               WHERE f.student_id=? ORDER BY pay.payment_date DESC""",
            (student_id,)
        ).fetchall()
    finally:
        conn.close()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, rightMargin=2*cm, leftMargin=2*cm,
                             topMargin=2*cm, bottomMargin=2*cm)
    styles = _base_styles()
    story = _doc_header(styles, "FEE STATEMENT",
                         f"{student.get('full_name','')}  |  {student.get('reg_no','')}")

    # Fee summary table
    story.append(Paragraph("Fee Summary", styles["EduCoreLabel"]))
    story.append(Spacer(1, 0.2*cm))
    fee_headers = ["Year", "Sem", "Amount Due (KES)", "Amount Paid (KES)", "Balance (KES)"]
    fee_rows = [fee_headers]
    for f in fees:
        fee_rows.append([
            f["academic_year"], str(f["semester"]),
            f"{f['amount_due']:,.2f}", f"{f['amount_paid']:,.2f}", f"{f['balance']:,.2f}",
        ])
    col_w = [2.5*cm, 1.5*cm, 4.5*cm, 4.5*cm, 4*cm]
    ft = Table(fee_rows, colWidths=col_w, repeatRows=1)
    ft.setStyle(_table_style_base())
    story.append(ft)
    story.append(Spacer(1, 0.5*cm))

    # Payment log
    story.append(Paragraph("Payment History", styles["EduCoreLabel"]))
    story.append(Spacer(1, 0.2*cm))
    pay_headers = ["Date", "Year", "Sem", "Method", "Reference", "Amount (KES)"]
    pay_rows = [pay_headers]
    for p in payments:
        pay_rows.append([
            p["payment_date"], p["academic_year"], str(p["semester"]),
            p["method"], p["reference_no"] or "—",
            f"{p['amount']:,.2f}",
        ])
    col_w2 = [2.5*cm, 2*cm, 1.2*cm, 2*cm, 4*cm, 3.5*cm]
    pt = Table(pay_rows, colWidths=col_w2, repeatRows=1)
    pt.setStyle(_table_style_base())
    story.append(pt)
    doc.build(story)
    buf.seek(0)
    return buf


# ─── Defaulters List ──────────────────────────────────────────────────────────

def generate_defaulters_list(academic_year: str, semester: int) -> io.BytesIO:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT s.reg_no, s.full_name, s.phone, s.email,
                      p.name AS program_name, f.amount_due, f.amount_paid, f.balance
               FROM fees f
               JOIN students s ON s.id=f.student_id
               LEFT JOIN programs p ON p.id=s.program_id
               WHERE f.academic_year=? AND f.semester=? AND f.balance > 0
               ORDER BY f.balance DESC""",
            (academic_year, semester)
        ).fetchall()
    finally:
        conn.close()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, rightMargin=2*cm, leftMargin=2*cm,
                             topMargin=2*cm, bottomMargin=2*cm)
    styles = _base_styles()
    story = _doc_header(styles, "FEE DEFAULTERS LIST",
                         f"{academic_year}  |  Semester {semester}")

    headers = ["#", "Reg No", "Name", "Programme", "Due (KES)", "Paid (KES)", "Balance (KES)"]
    table_rows = [headers]
    for i, r in enumerate(rows, 1):
        table_rows.append([
            str(i), r["reg_no"], r["full_name"], r["program_name"] or "—",
            f"{r['amount_due']:,.2f}", f"{r['amount_paid']:,.2f}", f"{r['balance']:,.2f}",
        ])
    col_w = [0.8*cm, 2.5*cm, 4.5*cm, 3.5*cm, 3*cm, 3*cm, 3*cm]
    t = Table(table_rows, colWidths=col_w, repeatRows=1)
    ts = _table_style_base()
    # Highlight balance column red if large
    ts.add("TEXTCOLOR", (6, 1), (6, -1), colors.HexColor("#cc3300"))
    ts.add("FONTNAME", (6, 1), (6, -1), "Helvetica-Bold")
    t.setStyle(ts)
    story.append(t)
    doc.build(story)
    buf.seek(0)
    return buf


