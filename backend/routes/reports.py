"""
routes/reports.py — PDF report generation endpoints.
Returns binary PDF content via Flask send_file.
"""

import logging
from flask import Blueprint, jsonify, request, send_file, session

from models.report import (
    generate_transcript,
    generate_class_list,
    generate_fee_statement,
    generate_defaulters_list,
)

logger = logging.getLogger(__name__)
reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


def _require_role(*roles: str):
    """Return error response if user not logged in OR role is not in allowed roles."""
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    role = session.get("role", "")
    if role not in roles:
        return jsonify({"error": "Forbidden: insufficient permissions"}), 403
    return None


@reports_bp.get("/transcript/<int:student_id>")
def transcript(student_id: int):
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    # Students can only view their own transcript
    if session.get("role") == "student" and session.get("student_id") != student_id:
        return jsonify({"error": "Forbidden"}), 403
    try:
        buf = generate_transcript(student_id)
        return send_file(
            buf,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=f"transcript_{student_id}.pdf",
        )
    except Exception as exc:
        logger.error("GET /reports/transcript/%s error: %s", student_id, exc)
        return jsonify({"error": str(exc)}), 500


@reports_bp.get("/class-list")
def class_list():
    guard = _require_role("admin", "staff", "viewer")
    if guard:
        return guard
    try:
        course_id     = request.args.get("course_id", type=int)
        academic_year = request.args.get("academic_year")
        semester      = request.args.get("semester", type=int)
        if not all([course_id, academic_year, semester]):
            return jsonify({"error": "course_id, academic_year, semester are required"}), 400
        buf = generate_class_list(course_id, academic_year, semester)
        return send_file(
            buf,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=f"class_list_{course_id}_{academic_year}_sem{semester}.pdf",
        )
    except Exception as exc:
        logger.error("GET /reports/class-list error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@reports_bp.get("/fee-statement/<int:student_id>")
def fee_statement(student_id: int):
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    if session.get("role") == "student" and session.get("student_id") != student_id:
        return jsonify({"error": "Forbidden"}), 403
    try:
        buf = generate_fee_statement(student_id)
        return send_file(
            buf,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=f"fee_statement_{student_id}.pdf",
        )
    except Exception as exc:
        logger.error("GET /reports/fee-statement/%s error: %s", student_id, exc)
        return jsonify({"error": str(exc)}), 500


@reports_bp.get("/defaulters")
def defaulters():
    guard = _require_role("admin", "staff", "viewer")
    if guard:
        return guard
    try:
        academic_year = request.args.get("academic_year")
        semester      = request.args.get("semester", type=int)
        if not academic_year or not semester:
            return jsonify({"error": "academic_year and semester are required"}), 400
        buf = generate_defaulters_list(academic_year, semester)
        return send_file(
            buf,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=f"defaulters_{academic_year}_sem{semester}.pdf",
        )
    except Exception as exc:
        logger.error("GET /reports/defaulters error: %s", exc)
        return jsonify({"error": str(exc)}), 500


