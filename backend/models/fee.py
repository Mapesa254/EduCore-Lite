"""
models/fee.py — Database operations for fees and payments tables.
"""

import logging
from typing import Any, Optional
from database import get_connection

logger = logging.getLogger(__name__)


def _row_to_dict(row) -> dict:
    return dict(row) if row else {}


# ─── Fees ────────────────────────────────────────────────────────────────────

def get_fees(
    student_id: Optional[int] = None,
    academic_year: Optional[str] = None,
    semester: Optional[int] = None,
    has_arrears: Optional[bool] = None,
) -> list[dict]:
    query = """
        SELECT f.*, s.full_name AS student_name, s.reg_no,
               p.name AS program_name
        FROM fees f
        JOIN students s ON s.id = f.student_id
        LEFT JOIN programs p ON p.id = s.program_id
        WHERE 1=1
    """
    params: list[Any] = []

    if student_id:
        query += " AND f.student_id = ?"
        params.append(student_id)
    if academic_year:
        query += " AND f.academic_year = ?"
        params.append(academic_year)
    if semester is not None:
        query += " AND f.semester = ?"
        params.append(semester)
    if has_arrears is True:
        query += " AND f.balance > 0"
    elif has_arrears is False:
        query += " AND f.balance <= 0"

    query += " ORDER BY f.academic_year DESC, f.semester DESC, s.full_name"

    try:
        conn = get_connection()
        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_fees error: %s", exc)
        raise


def get_fee_by_id(fee_id: int) -> Optional[dict]:
    try:
        conn = get_connection()
        row = conn.execute(
            """SELECT f.*, s.full_name AS student_name, s.reg_no
               FROM fees f JOIN students s ON s.id = f.student_id
               WHERE f.id=?""",
            (fee_id,),
        ).fetchone()
        conn.close()
        return _row_to_dict(row)
    except Exception as exc:
        logger.error("get_fee_by_id(%s) error: %s", fee_id, exc)
        raise


def create_fee(data: dict) -> int:
    try:
        conn = get_connection()
        cursor = conn.execute(
            """INSERT INTO fees (student_id, academic_year, semester, amount_due, amount_paid)
               VALUES (?,?,?,?,?)""",
            (
                data["student_id"],
                data["academic_year"],
                data["semester"],
                data.get("amount_due", 0),
                data.get("amount_paid", 0),
            ),
        )
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()
        return new_id
    except Exception as exc:
        logger.error("create_fee error: %s", exc)
        raise


def update_fee(fee_id: int, data: dict) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute(
            """UPDATE fees SET student_id=?, academic_year=?, semester=?,
               amount_due=?, amount_paid=? WHERE id=?""",
            (
                data["student_id"],
                data["academic_year"],
                data["semester"],
                data.get("amount_due", 0),
                data.get("amount_paid", 0),
                fee_id,
            ),
        )
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("update_fee(%s) error: %s", fee_id, exc)
        raise


def delete_fee(fee_id: int) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute("DELETE FROM fees WHERE id=?", (fee_id,))
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("delete_fee(%s) error: %s", fee_id, exc)
        raise


# ─── Payments ────────────────────────────────────────────────────────────────

def get_payments_for_fee(fee_id: int) -> list[dict]:
    try:
        conn = get_connection()
        rows = conn.execute(
            "SELECT * FROM payments WHERE fee_id=? ORDER BY payment_date DESC",
            (fee_id,),
        ).fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_payments_for_fee(%s) error: %s", fee_id, exc)
        raise


def record_payment(data: dict) -> int:
    """Insert a payment row and update the parent fee's amount_paid."""
    try:
        conn = get_connection()
        cursor = conn.execute(
            """INSERT INTO payments (fee_id, amount, payment_date, method, reference_no)
               VALUES (?,?,?,?,?)""",
            (
                data["fee_id"],
                data["amount"],
                data["payment_date"],
                data["method"],
                data.get("reference_no"),
            ),
        )
        new_id = cursor.lastrowid

        # Update cumulative amount_paid on the fee record
        conn.execute(
            "UPDATE fees SET amount_paid = amount_paid + ? WHERE id=?",
            (data["amount"], data["fee_id"]),
        )
        conn.commit()
        conn.close()
        return new_id
    except Exception as exc:
        logger.error("record_payment error: %s", exc)
        raise


def delete_payment(payment_id: int) -> bool:
    """Remove payment and reverse the amount on the parent fee."""
    try:
        conn = get_connection()
        row = conn.execute(
            "SELECT fee_id, amount FROM payments WHERE id=?", (payment_id,)
        ).fetchone()
        if not row:
            conn.close()
            return False

        conn.execute(
            "UPDATE fees SET amount_paid = amount_paid - ? WHERE id=?",
            (row["amount"], row["fee_id"]),
        )
        conn.execute("DELETE FROM payments WHERE id=?", (payment_id,))
        conn.commit()
        conn.close()
        return True
    except Exception as exc:
        logger.error("delete_payment(%s) error: %s", payment_id, exc)
        raise


def get_fee_summary() -> dict:
    """Dashboard-level totals: total due, paid, outstanding."""
    try:
        conn = get_connection()
        row = conn.execute(
            """SELECT
                   SUM(amount_due)  AS total_due,
                   SUM(amount_paid) AS total_paid,
                   SUM(balance)     AS total_balance,
                   COUNT(CASE WHEN balance > 0 THEN 1 END) AS arrears_count
               FROM fees"""
        ).fetchone()
        conn.close()
        return _row_to_dict(row)
    except Exception as exc:
        logger.error("get_fee_summary error: %s", exc)
        raise


