"""
routes/students.py — REST endpoints for students, programs, and users.
All DB access delegated to models/student.py.
"""

import logging
from flask import Blueprint, jsonify, request, session

from models.student import (
    get_all_students, get_student_by_id, get_student_by_reg_no,
    create_student, update_student, delete_student,
    get_all_programs, create_program, update_program, delete_program,
    get_all_users, create_user, update_user, delete_user,
)

logger = logging.getLogger(__name__)
students_bp = Blueprint("students", __name__, url_prefix="/api/students")
programs_bp = Blueprint("programs", __name__, url_prefix="/api/programs")
users_bp    = Blueprint("users",    __name__, url_prefix="/api/users")

# ─── Role guards ─────────────────────────────────────────────────────────────

def _require_role(*roles: str):
    """Return error response if user not logged in OR role is not in allowed roles."""
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    role = session.get("role", "")
    if role not in roles:
        return jsonify({"error": "Forbidden: insufficient permissions"}), 403
    return None


def _student_scope(student_id: int):
    """For student-role users: restrict to their own record."""
    role = session.get("role", "")
    if role == "student" and session.get("student_id") != student_id:
        return jsonify({"error": "Forbidden: you can only view your own records"}), 403
    return None


# ═══ Students ════════════════════════════════════════════════════════════════

@students_bp.get("/")
def list_students():
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    try:
        role = session.get("role", "")
        search    = request.args.get("search")
        status    = request.args.get("status")
        prog_id   = request.args.get("program_id", type=int)
        
        # Student role filter server-side
        if role == "student":
            student_id_session = session.get("student_id")
            students = [get_student_by_id(student_id_session)] if student_id_session else []
            # remove None if any
            students = [s for s in students if s]
        else:
            students  = get_all_students(search=search, status=status, program_id=prog_id)
            
        return jsonify({"data": students, "message": f"{len(students)} students found"})
    except Exception as exc:
        logger.error("GET /students/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@students_bp.get("/<int:student_id>")
def get_student(student_id: int):
    scope_err = _student_scope(student_id)
    if scope_err:
        return scope_err
    try:
        student = get_student_by_id(student_id)
        if not student:
            return jsonify({"error": "Student not found"}), 404
        return jsonify({"data": student, "message": "OK"})
    except Exception as exc:
        logger.error("GET /students/%s error: %s", student_id, exc)
        return jsonify({"error": str(exc)}), 500


@students_bp.post("/")
def add_student():
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        if not data.get("reg_no") or not data.get("full_name"):
            return jsonify({"error": "reg_no and full_name are required"}), 400
        if get_student_by_reg_no(data["reg_no"]):
            return jsonify({"error": f"Registration number {data['reg_no']} already exists"}), 409
        new_id = create_student(data)
        student = get_student_by_id(new_id)
        return jsonify({"data": student, "message": "Student created successfully"}), 201
    except Exception as exc:
        logger.error("POST /students/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@students_bp.put("/<int:student_id>")
def edit_student(student_id: int):
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        if not data.get("reg_no") or not data.get("full_name"):
            return jsonify({"error": "reg_no and full_name are required"}), 400
        existing = get_student_by_reg_no(data["reg_no"])
        if existing and existing["id"] != student_id:
            return jsonify({"error": f"Registration number {data['reg_no']} already in use"}), 409
        updated = update_student(student_id, data)
        if not updated:
            return jsonify({"error": "Student not found"}), 404
        student = get_student_by_id(student_id)
        return jsonify({"data": student, "message": "Student updated successfully"})
    except Exception as exc:
        logger.error("PUT /students/%s error: %s", student_id, exc)
        return jsonify({"error": str(exc)}), 500


@students_bp.delete("/<int:student_id>")
def remove_student(student_id: int):
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        deleted = delete_student(student_id)
        if not deleted:
            return jsonify({"error": "Student not found"}), 404
        return jsonify({"data": None, "message": "Student deleted successfully"})
    except Exception as exc:
        logger.error("DELETE /students/%s error: %s", student_id, exc)
        return jsonify({"error": str(exc)}), 500


@students_bp.get("/<int:student_id>/grades")
def student_grades(student_id: int):
    """
    FR-GRD-04 / SRS 3.3.2 — Returns all enrolled courses with grades for a student,
    plus cumulative GPA. Student role may only access their own record.
    """
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401

    scope_err = _student_scope(student_id)
    if scope_err:
        return scope_err

    try:
        from database import get_connection
        conn = get_connection()

        # Full enrollment + grade history for student
        enrollments = conn.execute("""
            SELECT e.id AS enrollment_id, e.academic_year, e.semester,
                   c.id AS course_id, c.code, c.title, c.credits,
                   g.cat_score, g.exam_score, g.total, g.grade, g.points, g.id AS grade_id
            FROM enrollments e
            JOIN courses c ON c.id = e.course_id
            LEFT JOIN grades g ON g.enrollment_id = e.id
            WHERE e.student_id = ?
            ORDER BY e.academic_year, e.semester, c.code
        """, (student_id,)).fetchall()

        # Cumulative GPA (credit-weighted)
        gpa_row = conn.execute("""
            SELECT
                COALESCE(SUM(c.credits * g.points), 0)  AS quality_points,
                COALESCE(SUM(c.credits), 0)              AS total_credits,
                COUNT(g.id)                               AS graded_count
            FROM enrollments e
            JOIN courses  c ON c.id = e.course_id
            JOIN grades   g ON g.enrollment_id = e.id
            WHERE e.student_id = ? AND g.points IS NOT NULL
        """, (student_id,)).fetchone()

        conn.close()

        credits = gpa_row["total_credits"] or 0
        qpts    = gpa_row["quality_points"] or 0
        gpa     = round(qpts / credits, 2) if credits > 0 else 0.0

        return jsonify({
            "data": {
                "enrollments": [dict(r) for r in enrollments],
                "gpa": {
                    "cumulative_gpa":  gpa,
                    "total_credits":   credits,
                    "quality_points":  round(qpts, 2),
                    "graded_count":    gpa_row["graded_count"],
                },
            },
            "message": f"{len(enrollments)} enrollment records",
        })
    except Exception as exc:
        logger.error("GET /students/%s/grades error: %s", student_id, exc)
        return jsonify({"error": str(exc)}), 500


# ═══ Programs ════════════════════════════════════════════════════════════════

@programs_bp.get("/")
def list_programs():
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    try:
        programs = get_all_programs()
        return jsonify({"data": programs, "message": f"{len(programs)} programs"})
    except Exception as exc:
        logger.error("GET /programs/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@programs_bp.post("/")
def add_program():
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        if not data.get("name") or not data.get("department"):
            return jsonify({"error": "name and department are required"}), 400
        new_id = create_program(data)
        programs = get_all_programs()
        created = next((p for p in programs if p["id"] == new_id), None)
        return jsonify({"data": created, "message": "Program created"}), 201
    except Exception as exc:
        logger.error("POST /programs/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@programs_bp.put("/<int:program_id>")
def edit_program(program_id: int):
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        updated = update_program(program_id, data)
        if not updated:
            return jsonify({"error": "Program not found"}), 404
        return jsonify({"data": None, "message": "Program updated"})
    except Exception as exc:
        logger.error("PUT /programs/%s error: %s", program_id, exc)
        return jsonify({"error": str(exc)}), 500


@programs_bp.delete("/<int:program_id>")
def remove_program(program_id: int):
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        deleted = delete_program(program_id)
        if not deleted:
            return jsonify({"error": "Program not found"}), 404
        return jsonify({"data": None, "message": "Program deleted"})
    except Exception as exc:
        logger.error("DELETE /programs/%s error: %s", program_id, exc)
        return jsonify({"error": str(exc)}), 500


# ═══ Users ═══════════════════════════════════════════════════════════════════

@users_bp.get("/")
def list_users():
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        users = get_all_users()
        return jsonify({"data": users, "message": f"{len(users)} users"})
    except Exception as exc:
        logger.error("GET /users/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@users_bp.post("/")
def add_user():
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        if not data.get("username") or not data.get("password"):
            return jsonify({"error": "username and password are required"}), 400
        new_id = create_user(data)
        return jsonify({"data": {"id": new_id}, "message": "User created"}), 201
    except Exception as exc:
        logger.error("POST /users/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@users_bp.put("/<int:user_id>")
def edit_user(user_id: int):
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        updated = update_user(user_id, data)
        if not updated:
            return jsonify({"error": "User not found"}), 404
        return jsonify({"data": None, "message": "User updated"})
    except Exception as exc:
        logger.error("PUT /users/%s error: %s", user_id, exc)
        return jsonify({"error": str(exc)}), 500


@users_bp.delete("/<int:user_id>")
def remove_user(user_id: int):
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        if user_id == session.get("user_id"):
            return jsonify({"error": "Cannot delete your own account"}), 400
        deleted = delete_user(user_id)
        if not deleted:
            return jsonify({"error": "User not found"}), 404
        return jsonify({"data": None, "message": "User deleted"})
    except Exception as exc:
        logger.error("DELETE /users/%s error: %s", user_id, exc)
        return jsonify({"error": str(exc)}), 500


