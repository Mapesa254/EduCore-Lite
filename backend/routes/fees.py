"""
routes/fees.py — REST endpoints for fees and payments.
"""

import logging
from flask import Blueprint, jsonify, request, session

from models.fee import (
    get_fees, get_fee_by_id,
    create_fee, update_fee, delete_fee,
    get_payments_for_fee, record_payment, delete_payment,
    get_fee_summary,
)

logger = logging.getLogger(__name__)
fees_bp     = Blueprint("fees",     __name__, url_prefix="/api/fees")
payments_bp = Blueprint("payments", __name__, url_prefix="/api/payments")


def _require_role(*roles: str):
    """Return error response if user not logged in OR role is not in allowed roles."""
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    role = session.get("role", "")
    if role not in roles:
        return jsonify({"error": "Forbidden: insufficient permissions"}), 403
    return None


# ═══ Fees ════════════════════════════════════════════════════════════════════

@fees_bp.get("/summary")
def fee_summary():
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    try:
        summary = get_fee_summary()
        return jsonify({"data": summary, "message": "OK"})
    except Exception as exc:
        logger.error("GET /fees/summary error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@fees_bp.get("/")
def list_fees():
    if "user_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    try:
        student_id    = request.args.get("student_id",    type=int)
        academic_year = request.args.get("academic_year")
        semester      = request.args.get("semester",      type=int)
        has_arrears   = request.args.get("has_arrears")

        # Student role: restrict to own records
        if session.get("role") == "student":
            student_id = session.get("student_id")

        arrears_filter = None
        if has_arrears == "true":
            arrears_filter = True
        elif has_arrears == "false":
            arrears_filter = False

        fees = get_fees(
            student_id=student_id,
            academic_year=academic_year,
            semester=semester,
            has_arrears=arrears_filter,
        )
        return jsonify({"data": fees, "message": f"{len(fees)} records"})
    except Exception as exc:
        logger.error("GET /fees/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@fees_bp.get("/<int:fee_id>")
def get_fee(fee_id: int):
    try:
        fee = get_fee_by_id(fee_id)
        if not fee:
            return jsonify({"error": "Fee record not found"}), 404
        return jsonify({"data": fee, "message": "OK"})
    except Exception as exc:
        logger.error("GET /fees/%s error: %s", fee_id, exc)
        return jsonify({"error": str(exc)}), 500


@fees_bp.post("/")
def add_fee():
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        required = ["student_id", "academic_year", "semester", "amount_due"]
        missing  = [k for k in required if data.get(k) is None]
        if missing:
            return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400
        new_id = create_fee(data)
        fee    = get_fee_by_id(new_id)
        return jsonify({"data": fee, "message": "Fee record created"}), 201
    except Exception as exc:
        if "UNIQUE constraint" in str(exc):
            return jsonify({"error": "Fee record already exists for this student/year/semester"}), 409
        logger.error("POST /fees/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@fees_bp.put("/<int:fee_id>")
def edit_fee(fee_id: int):
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        data    = request.get_json(force=True)
        updated = update_fee(fee_id, data)
        if not updated:
            return jsonify({"error": "Fee record not found"}), 404
        fee = get_fee_by_id(fee_id)
        return jsonify({"data": fee, "message": "Fee record updated"})
    except Exception as exc:
        logger.error("PUT /fees/%s error: %s", fee_id, exc)
        return jsonify({"error": str(exc)}), 500


@fees_bp.delete("/<int:fee_id>")
def remove_fee(fee_id: int):
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        deleted = delete_fee(fee_id)
        if not deleted:
            return jsonify({"error": "Fee record not found"}), 404
        return jsonify({"data": None, "message": "Fee record deleted"})
    except Exception as exc:
        logger.error("DELETE /fees/%s error: %s", fee_id, exc)
        return jsonify({"error": str(exc)}), 500


# ═══ Payments ════════════════════════════════════════════════════════════════

@payments_bp.get("/fee/<int:fee_id>")
def list_payments(fee_id: int):
    try:
        payments = get_payments_for_fee(fee_id)
        return jsonify({"data": payments, "message": f"{len(payments)} payments"})
    except Exception as exc:
        logger.error("GET /payments/fee/%s error: %s", fee_id, exc)
        return jsonify({"error": str(exc)}), 500


@payments_bp.post("/")
def add_payment():
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        data = request.get_json(force=True)
        required = ["fee_id", "amount", "payment_date", "method"]
        missing  = [k for k in required if not data.get(k)]
        if missing:
            return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400
        if float(data["amount"]) <= 0:
            return jsonify({"error": "Payment amount must be greater than 0"}), 400
        new_id = record_payment(data)
        return jsonify({"data": {"id": new_id}, "message": "Payment recorded"}), 201
    except Exception as exc:
        logger.error("POST /payments/ error: %s", exc)
        return jsonify({"error": str(exc)}), 500


@payments_bp.delete("/<int:payment_id>")
def remove_payment(payment_id: int):
    guard = _require_role("admin", "staff")
    if guard:
        return guard
    try:
        deleted = delete_payment(payment_id)
        if not deleted:
            return jsonify({"error": "Payment not found"}), 404
        return jsonify({"data": None, "message": "Payment reversed and deleted"})
    except Exception as exc:
        logger.error("DELETE /payments/%s error: %s", payment_id, exc)
        return jsonify({"error": str(exc)}), 500


