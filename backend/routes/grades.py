"""
routes/grades.py — REST endpoints for grades.

Role permissions:
  admin   — full CRUD on all grades
  staff   — full CRUD (operational, not finance-specific)
  lecturer— GET grades and POST/PUT grades only for their assigned courses
  viewer  — GET only (no write)
  student — GET only their own enrollment grades (enforced upstream in enrollments)
"""

import logging
from flask import Blueprint, jsonify, request, session

from database import get_connection
from models.grade import (
    get_grade_by_enrollment,
    get_grades_for_course,
    upsert_grade,
    delete_grade,
)
from models.course import is_lecturer_assigned

logger = logging.getLogger(__name__)
grades_bp = Blueprint("grades", __name__, url_prefix="/api/grades")


def _require_role(*roles: str):
    role = session.get("role", "")
    if role not in roles:
        return jsonify({"error": "Forbidden: insufficient permissions"}), 403
    return None


def _lecturer_owns_course(course_id: int) -> bool:
    """Return True if the logged-in lecturer is assigned to this course."""
    return is_lecturer_assigned(session.get("user_id"), course_id)


def _get_course_for_enrollment(enrollment_id: int):
    """Return the course_id for a given enrollment row."""
    conn = get_connection()
    row = conn.execute(
        "SELECT course_id FROM enrollments WHERE id=?", (enrollment_id,)
    ).fetchone()
    conn.close()
    return row["course_id"] if row else None


# ─── Grade list for a course (staff / lecturer / admin) ──────────────────────

@grades_bp.get("/course/<int:course_id>")
def list_grades_for_course(course_id: int):
    role = session.get("role", "")
    if role == "lecturer":
        if not _lecturer_owns_course(course_id):
            return jsonify({"error": "Forbidden: you are not assigned to this course"}), 403
    elif role in ("admin", "staff", "viewer"):
        pass
    else:
        return jsonify({"error": "Forbidden"}), 403

    try:
        academic_year = request.args.get("academic_year")
        semester      = request.args.get("semester", type=int)
        grades = get_grades_for_course(
            course_id=course_id,
            academic_year=academic_year,
            semester=semester,
        )
        return jsonify({"data": grades, "message": f"{len(grades)} grade records"})
    except Exception as exc:
        logger.error("GET /grades/course/%s error: %s", course_id, exc)
        return jsonify({"error": str(exc)}), 500


# ─── Single grade by enrollment ───────────────────────────────────────────────

@grades_bp.get("/enrollment/<int:enrollment_id>")
def get_grade(enrollment_id: int):
    try:
        grade = get_grade_by_enrollment(enrollment_id)
        if not grade:
            return jsonify({"error": "Grade not found"}), 404
        return jsonify({"data": grade, "message": "OK"})
    except Exception as exc:
        logger.error("GET /grades/enrollment/%s error: %s", enrollment_id, exc)
        return jsonify({"error": str(exc)}), 500


# ─── Save (upsert) grade ──────────────────────────────────────────────────────

@grades_bp.post("/enrollment/<int:enrollment_id>")
def save_grade(enrollment_id: int):
    role = session.get("role", "")
    if role == "lecturer":
        course_id = _get_course_for_enrollment(enrollment_id)
        if course_id is None or not _lecturer_owns_course(course_id):
            return jsonify({"error": "Forbidden: you are not assigned to this course"}), 403
    elif role in ("admin", "staff"):
        pass
    else:
        return jsonify({"error": "Forbidden: insufficient permissions"}), 403

    try:
        data       = request.get_json(force=True)
        cat_score  = float(data.get("cat_score", 0))
        exam_score = float(data.get("exam_score", 0))

        if not (0 <= cat_score <= 30):
            return jsonify({"error": "cat_score must be between 0 and 30"}), 400
        if not (0 <= exam_score <= 70):
            return jsonify({"error": "exam_score must be between 0 and 70"}), 400

        result = upsert_grade(enrollment_id, cat_score, exam_score)
        return jsonify({"data": result, "message": "Grade saved successfully"})
    except Exception as exc:
        logger.error("POST /grades/enrollment/%s error: %s", enrollment_id, exc)
        return jsonify({"error": str(exc)}), 500


# ─── Delete grade ─────────────────────────────────────────────────────────────

@grades_bp.delete("/<int:grade_id>")
def remove_grade(grade_id: int):
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        deleted = delete_grade(grade_id)
        if not deleted:
            return jsonify({"error": "Grade not found"}), 404
        return jsonify({"data": None, "message": "Grade deleted"})
    except Exception as exc:
        logger.error("DELETE /grades/%s error: %s", grade_id, exc)
        return jsonify({"error": str(exc)}), 500


