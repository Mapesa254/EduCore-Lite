"""
routes/courses.py — REST endpoints for courses and enrollments.

Role permissions:
  Courses catalogue:  admin can CRUD; others read-only
  My Assignments:     lecturer-only endpoint returning their courses
  Enrollments:        admin/staff/lecturer can create; student filtered server-side
"""

import logging
from flask import Blueprint, jsonify, request, session

from models.course import (
    get_all_courses, get_course_by_id,
    create_course, update_course, delete_course,
    get_enrollments, create_enrollment, delete_enrollment,
    get_student_gpa,
    get_courses_for_lecturer, is_lecturer_assigned,
    update_lecturer_assignments, batch_enroll_students,
)

logger = logging.getLogger(__name__)
courses_bp     = Blueprint("courses",     __name__, url_prefix="/api/courses")
enrollments_bp = Blueprint("enrollments", __name__, url_prefix="/api/enrollments")


def _require_role(*roles: str):
    """Return error response if user not logged in OR role is not in allowed roles."""
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    role = session.get("role", "")
    if role not in roles:
        return jsonify({"error": "Forbidden: insufficient permissions"}), 403
    return None


# ═══ Courses ══════════════════════════════════════════════════════════════════

@courses_bp.get("/my-assignments")
def lecturer_courses():
    """Return only courses assigned to the currently logged-in lecturer."""
    if session.get("role") != "lecturer":
        return jsonify({"error": "Forbidden"}), 403
    try:
        courses = get_courses_for_lecturer(session["user_id"])
        return jsonify({"data": courses, "message": f"{len(courses)} courses"})
    except Exception as exc:
        logger.error("GET /courses/my-assignments error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@courses_bp.get("/")
def list_courses():
    # All authenticated roles may list courses (students see their enrolled courses
    # via enrollments; the catalogue itself is admin/staff/viewer/lecturer only
    # but we allow the request — the frontend hides this tab for student/staff_finance)
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    try:
        prog_id = request.args.get("program_id", type=int)
        search  = request.args.get("search")
        courses = get_all_courses(program_id=prog_id, search=search)
        return jsonify({"data": courses, "message": f"{len(courses)} courses"})
    except Exception as exc:
        logger.error("GET /courses/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@courses_bp.get("/<int:course_id>")
def get_course(course_id: int):
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    try:
        course = get_course_by_id(course_id)
        if not course:
            return jsonify({"error": "Course not found"}), 404
        return jsonify({"data": course, "message": "OK"})
    except Exception as exc:
        logger.error("GET /courses/%s error: %s", course_id, exc)
        return jsonify({"error": str(exc)}), 500


@courses_bp.post("/")
def add_course():
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        if not data.get("code") or not data.get("title"):
            return jsonify({"error": "code and title are required"}), 400
        new_id = create_course(data)
        course = get_course_by_id(new_id)
        return jsonify({"data": course, "message": "Course created"}), 201
    except Exception as exc:
        logger.error("POST /courses/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@courses_bp.put("/<int:course_id>")
def edit_course(course_id: int):
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        updated = update_course(course_id, data)
        if not updated:
            return jsonify({"error": "Course not found"}), 404
        course = get_course_by_id(course_id)
        return jsonify({"data": course, "message": "Course updated"})
    except Exception as exc:
        logger.error("PUT /courses/%s error: %s", course_id, exc)
        return jsonify({"error": str(exc)}), 500


@courses_bp.delete("/<int:course_id>")
def remove_course(course_id: int):
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        deleted = delete_course(course_id)
        if not deleted:
            return jsonify({"error": "Course not found"}), 404
        return jsonify({"data": None, "message": "Course deleted"})
    except Exception as exc:
        logger.error("DELETE /courses/%s error: %s", course_id, exc)
        return jsonify({"error": str(exc)}), 500


@courses_bp.post("/lecturer/<int:user_id>")
def set_lecturer_assignments(user_id: int):
    """Update which units are assigned to a specific lecturer."""
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        course_ids = data.get("course_ids", [])
        update_lecturer_assignments(user_id, course_ids)
        return jsonify({"data": None, "message": "Assignments updated"})
    except Exception as exc:
        logger.error("POST /courses/lecturer/%s error: %s", user_id, exc)
        return jsonify({"error": str(exc)}), 500


# ═══ Enrollments ═════════════════════════════════════════════════════════════

@enrollments_bp.get("/")
def list_enrollments():
    role = session.get("role", "")
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401

    student_id    = request.args.get("student_id",    type=int)
    course_id     = request.args.get("course_id",     type=int)
    academic_year = request.args.get("academic_year")
    semester      = request.args.get("semester",      type=int)

    # Students can only see their own enrollments — override any supplied filter
    if role == "student":
        student_id = session.get("student_id")

    # Lecturer: must filter to one of their assigned courses
    elif role == "lecturer":
        if course_id and not is_lecturer_assigned(session["user_id"], course_id):
            return jsonify({"error": "Forbidden: not your course"}), 403
        if not course_id:
            return jsonify({"error": "Please supply course_id to filter enrollments"}), 400

    try:
        enrollments = get_enrollments(
            student_id=student_id,
            course_id=course_id,
            academic_year=academic_year,
            semester=semester,
        )
        return jsonify({"data": enrollments, "message": f"{len(enrollments)} enrollments"})
    except Exception as exc:
        logger.error("GET /enrollments/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@enrollments_bp.post("/")
def add_enrollment():
    role = session.get("role", "")
    if role not in ("admin", "staff", "lecturer"):
        return jsonify({"error": "Forbidden: insufficient permissions"}), 403
        
    try:
        data = request.get_json(force=True)
        required = ["student_id", "course_id", "academic_year", "semester"]
        missing  = [k for k in required if not data.get(k)]
        if missing:
            return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400
            
        if role == "lecturer" and not is_lecturer_assigned(session["user_id"], data["course_id"]):
            return jsonify({"error": "Forbidden: you can only enroll students in your own courses"}), 403
            
        new_id = create_enrollment(data)
        return jsonify({"data": {"id": new_id}, "message": "Enrollment created"}), 201
    except Exception as exc:
        if "UNIQUE constraint" in str(exc):
            return jsonify({"error": "Student already enrolled in this course for this period"}), 409
        logger.error("POST /enrollments/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@enrollments_bp.delete("/<int:enrollment_id>")
def remove_enrollment(enrollment_id: int):
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        deleted = delete_enrollment(enrollment_id)
        if not deleted:
            return jsonify({"error": "Enrollment not found"}), 404
        return jsonify({"data": None, "message": "Enrollment removed"})
    except Exception as exc:
        logger.error("DELETE /enrollments/%s error: %s", enrollment_id, exc)
        return jsonify({"error": str(exc)}), 500


@enrollments_bp.post("/batch")
def batch_enroll():
    """Bulk enroll all active students from a programme (Course) into a specific Unit roster."""
    guard = _require_role("admin")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        # course_id = the programme id, unit_id = the subject id
        required = ["course_id", "unit_id", "academic_year", "semester", "year_of_study"]
        missing = [k for k in required if not data.get(k)]
        if missing:
            return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400
            
        count = batch_enroll_students(
            course_id=int(data["course_id"]),
            unit_id=int(data["unit_id"]),
            academic_year=data["academic_year"],
            semester=int(data["semester"]),
            year_of_study=int(data["year_of_study"])
        )
        return jsonify({"data": {"enrolled_count": count}, "message": f"Successfully enrolled {count} students"})
    except Exception as exc:
        logger.error("POST /enrollments/batch error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@enrollments_bp.get("/gpa/<int:student_id>")
def student_gpa(student_id: int):
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    try:
        if session.get("role") == "student" and session.get("student_id") != student_id:
            return jsonify({"error": "Forbidden"}), 403
        gpa = get_student_gpa(student_id)
        return jsonify({"data": gpa, "message": "OK"})
    except Exception as exc:
        logger.error("GET /enrollments/gpa/%s error: %s", student_id, exc)
        return jsonify({"error": str(exc)}), 500


