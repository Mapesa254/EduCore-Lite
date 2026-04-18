"""
models/course.py — Database operations for courses, enrollments, and lecturer assignments.
"""

import logging
from typing import Any, Optional
from database import get_connection

logger = logging.getLogger(__name__)


def _row_to_dict(row) -> dict:
    return dict(row) if row else {}


# ─── Courses ─────────────────────────────────────────────────────────────────

def get_all_courses(
    program_id: Optional[int] = None,
    search: Optional[str] = None,
) -> list[dict]:
    query = """
        SELECT c.*, p.name AS program_name
        FROM courses c
        LEFT JOIN programs p ON c.program_id = p.id
        WHERE 1=1
    """
    params: list[Any] = []

    if program_id:
        query += " AND c.program_id = ?"
        params.append(program_id)
    if search:
        like = f"%{search}%"
        query += " AND (c.title LIKE ? OR c.code LIKE ?)"
        params.extend([like, like])

    query += " ORDER BY c.code"

    try:
        conn = get_connection()
        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_all_courses error: %s", exc)
        raise


def get_courses_for_lecturer(user_id: int) -> list[dict]:
    """Return courses assigned to a given lecturer user."""
    try:
        conn = get_connection()
        rows = conn.execute("""
            SELECT c.*, p.name AS program_name
            FROM courses c
            JOIN course_lecturer cl ON cl.course_id = c.id
            LEFT JOIN programs p ON c.program_id = p.id
            WHERE cl.user_id = ?
            ORDER BY c.year_offered, c.semester, c.code
        """, (user_id,)).fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_courses_for_lecturer(%s) error: %s", user_id, exc)
        raise


def is_lecturer_assigned(user_id: int, course_id: int) -> bool:
    """Return True if the lecturer (user_id) is assigned to teach course_id."""
    try:
        conn = get_connection()
        row = conn.execute(
            "SELECT id FROM course_lecturer WHERE user_id=? AND course_id=?",
            (user_id, course_id)
        ).fetchone()
        conn.close()
        return row is not None
    except Exception as exc:
        logger.error("is_lecturer_assigned(%s, %s) error: %s", user_id, course_id, exc)
        raise


def update_lecturer_assignments(user_id: int, course_ids: list[int]) -> bool:
    """Reassign units to a lecturer by replacing their current assignments."""
    try:
        conn = get_connection()
        conn.execute("DELETE FROM course_lecturer WHERE user_id = ?", (user_id,))
        for cid in course_ids:
            conn.execute(
                "INSERT INTO course_lecturer (user_id, course_id) VALUES (?, ?)",
                (user_id, cid)
            )
        conn.commit()
        conn.close()
        return True
    except Exception as exc:
        logger.error("update_lecturer_assignments(%s) error: %s", user_id, exc)
        raise


def get_course_by_id(course_id: int) -> Optional[dict]:
    try:
        conn = get_connection()
        row = conn.execute(
            """SELECT c.*, p.name AS program_name
               FROM courses c LEFT JOIN programs p ON c.program_id = p.id
               WHERE c.id = ?""",
            (course_id,),
        ).fetchone()
        conn.close()
        return _row_to_dict(row)
    except Exception as exc:
        logger.error("get_course_by_id(%s) error: %s", course_id, exc)
        raise


def create_course(data: dict) -> int:
    try:
        conn = get_connection()
        cursor = conn.execute(
            """INSERT INTO courses (code, title, credits, program_id, semester, year_offered)
               VALUES (?,?,?,?,?,?)""",
            (
                data["code"],
                data["title"],
                data.get("credits", 3),
                data.get("program_id"),
                data.get("semester", 1),
                data.get("year_offered", 1),
            ),
        )
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()
        return new_id
    except Exception as exc:
        logger.error("create_course error: %s", exc)
        raise


def update_course(course_id: int, data: dict) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute(
            """UPDATE courses SET code=?, title=?, credits=?, program_id=?,
               semester=?, year_offered=? WHERE id=?""",
            (
                data["code"],
                data["title"],
                data.get("credits", 3),
                data.get("program_id"),
                data.get("semester", 1),
                data.get("year_offered", 1),
                course_id,
            ),
        )
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("update_course(%s) error: %s", course_id, exc)
        raise


def delete_course(course_id: int) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute("DELETE FROM courses WHERE id=?", (course_id,))
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("delete_course(%s) error: %s", course_id, exc)
        raise


# ─── Enrollments ─────────────────────────────────────────────────────────────

def get_enrollments(
    student_id: Optional[int] = None,
    course_id: Optional[int] = None,
    academic_year: Optional[str] = None,
    semester: Optional[int] = None,
) -> list[dict]:
    query = """
        SELECT e.*, s.full_name AS student_name, s.reg_no,
               c.code AS course_code, c.title AS course_title, c.credits,
               g.cat_score, g.exam_score, g.total, g.grade, g.points, g.id AS grade_id
        FROM enrollments e
        JOIN students s ON e.student_id = s.id
        JOIN courses  c ON e.course_id  = c.id
        LEFT JOIN grades g ON g.enrollment_id = e.id
        WHERE 1=1
    """
    params: list[Any] = []

    if student_id:
        query += " AND e.student_id = ?"
        params.append(student_id)
    if course_id:
        query += " AND e.course_id = ?"
        params.append(course_id)
    if academic_year:
        query += " AND e.academic_year = ?"
        params.append(academic_year)
    if semester is not None:
        query += " AND e.semester = ?"
        params.append(semester)

    query += " ORDER BY s.full_name, c.code"

    try:
        conn = get_connection()
        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_enrollments error: %s", exc)
        raise


def create_enrollment(data: dict) -> int:
    try:
        conn = get_connection()
        cursor = conn.execute(
            """INSERT INTO enrollments (student_id, course_id, academic_year, semester)
               VALUES (?,?,?,?)""",
            (data["student_id"], data["course_id"], data["academic_year"], data["semester"]),
        )
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()
        return new_id
    except Exception as exc:
        logger.error("create_enrollment error: %s", exc)
        raise


def batch_enroll_students(
    course_id: int, 
    unit_id: int, 
    academic_year: str, 
    semester: int, 
    year_of_study: int
) -> int:
    """Enroll all active students from a specific programme/course into a particular unit roster."""
    try:
        conn = get_connection()
        # Find all active students in the target programme and year level
        students = conn.execute(
            "SELECT id FROM students WHERE program_id = ? AND year_of_study = ? AND status='active'",
            (course_id, year_of_study)
        ).fetchall()
        
        count = 0
        for s in students:
            try:
                # Use INSERT OR IGNORE to avoid duplicates if some are already enrolled
                conn.execute(
                    """INSERT OR IGNORE INTO enrollments (student_id, course_id, academic_year, semester)
                       VALUES (?,?,?,?)""",
                    (s["id"], unit_id, academic_year, semester)
                )
                count += 1
            except Exception:
                pass
        
        conn.commit()
        conn.close()
        return count
    except Exception as exc:
        logger.error("batch_enroll_students error: %s", exc)
        raise


def delete_enrollment(enrollment_id: int) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute("DELETE FROM enrollments WHERE id=?", (enrollment_id,))
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("delete_enrollment(%s) error: %s", enrollment_id, exc)
        raise


def get_student_gpa(student_id: int) -> dict:
    """Calculate cumulative GPA (4.0 scale) for a student across all semesters."""
    try:
        conn = get_connection()
        row = conn.execute(
            """SELECT
                   SUM(c.credits * g.points) AS quality_points,
                   SUM(c.credits)            AS total_credits,
                   COUNT(g.id)               AS graded_count
               FROM enrollments e
               JOIN courses c ON c.id = e.course_id
               JOIN grades  g ON g.enrollment_id = e.id
               WHERE e.student_id = ? AND g.points IS NOT NULL""",
            (student_id,),
        ).fetchone()
        conn.close()
        data = _row_to_dict(row)
        quality = data.get("quality_points") or 0
        credits = data.get("total_credits") or 0
        gpa = round(quality / credits, 2) if credits > 0 else 0.0
        return {"gpa": gpa, "total_credits": credits, "graded_count": data.get("graded_count", 0)}
    except Exception as exc:
        logger.error("get_student_gpa(%s) error: %s", student_id, exc)
        raise


