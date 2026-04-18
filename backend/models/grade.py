"""
models/grade.py — Database operations for grades table.
Handles grade entry, auto-computation of letter grade and GPA points.
"""

import logging
from typing import Optional
from database import get_connection

logger = logging.getLogger(__name__)

# ─── Grade computation helpers ───────────────────────────────────────────────

GRADE_SCALE: list[tuple[float, str, float]] = [
    (70.0, "A", 4.0),
    (60.0, "B", 3.0),
    (50.0, "C", 2.0),
    (40.0, "D", 1.0),
    (0.0,  "E", 0.0),
]


def compute_grade(total: float) -> tuple[str, float]:
    """Return (letter_grade, gpa_points) for a numeric total (0-100)."""
    for threshold, letter, points in GRADE_SCALE:
        if total >= threshold:
            return letter, points
    return "E", 0.0


def _row_to_dict(row) -> dict:
    return dict(row) if row else {}


# ─── Read ────────────────────────────────────────────────────────────────────

def get_grade_by_enrollment(enrollment_id: int) -> Optional[dict]:
    try:
        conn = get_connection()
        row = conn.execute(
            "SELECT * FROM grades WHERE enrollment_id=?", (enrollment_id,)
        ).fetchone()
        conn.close()
        return _row_to_dict(row)
    except Exception as exc:
        logger.error("get_grade_by_enrollment(%s) error: %s", enrollment_id, exc)
        raise


def get_grades_for_course(
    course_id: int,
    academic_year: Optional[str] = None,
    semester: Optional[int] = None,
) -> list[dict]:
    """Return all graded enrollments for a given course, joined with student info."""
    query = """
        SELECT g.*, e.academic_year, e.semester,
               s.full_name AS student_name, s.reg_no,
               c.code AS course_code, c.title AS course_title
        FROM grades g
        JOIN enrollments e ON e.id = g.enrollment_id
        JOIN students  s  ON s.id = e.student_id
        JOIN courses   c  ON c.id = e.course_id
        WHERE e.course_id = ?
    """
    params: list = [course_id]
    if academic_year:
        query += " AND e.academic_year = ?"
        params.append(academic_year)
    if semester is not None:
        query += " AND e.semester = ?"
        params.append(semester)
    query += " ORDER BY s.full_name"

    try:
        conn = get_connection()
        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_grades_for_course(%s) error: %s", course_id, exc)
        raise


# ─── Write ───────────────────────────────────────────────────────────────────

def upsert_grade(enrollment_id: int, cat_score: float, exam_score: float) -> dict:
    """Insert or replace a grade record, auto-computing letter grade and points."""
    total = round(cat_score + exam_score, 2)
    letter, points = compute_grade(total)

    try:
        conn = get_connection()
        existing = conn.execute(
            "SELECT id FROM grades WHERE enrollment_id=?", (enrollment_id,)
        ).fetchone()

        if existing:
            conn.execute(
                """UPDATE grades SET cat_score=?, exam_score=?, grade=?, points=?
                   WHERE enrollment_id=?""",
                (cat_score, exam_score, letter, points, enrollment_id),
            )
        else:
            conn.execute(
                """INSERT INTO grades (enrollment_id, cat_score, exam_score, grade, points)
                   VALUES (?,?,?,?,?)""",
                (enrollment_id, cat_score, exam_score, letter, points),
            )
        conn.commit()
        conn.close()
        return {"total": total, "grade": letter, "points": points}
    except Exception as exc:
        logger.error("upsert_grade(%s) error: %s", enrollment_id, exc)
        raise


def delete_grade(grade_id: int) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute("DELETE FROM grades WHERE id=?", (grade_id,))
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("delete_grade(%s) error: %s", grade_id, exc)
        raise


