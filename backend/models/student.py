"""
models/student.py — All database operations for the students table.
Routes must never query SQLite directly; always call functions from here.
"""

import logging
from typing import Any, Optional
from database import get_connection

logger = logging.getLogger(__name__)


def _row_to_dict(row) -> dict:
    return dict(row) if row else {}


# ─── Read ────────────────────────────────────────────────────────────────────

def get_all_students(
    search: Optional[str] = None,
    status: Optional[str] = None,
    program_id: Optional[int] = None,
) -> list[dict]:
    """Return all students with optional filters. Joins program name."""
    query = """
        SELECT s.*, p.name AS program_name
        FROM students s
        LEFT JOIN programs p ON s.program_id = p.id
        WHERE 1=1
    """
    params: list[Any] = []

    if search:
        query += " AND (s.full_name LIKE ? OR s.reg_no LIKE ? OR s.email LIKE ?)"
        like = f"%{search}%"
        params.extend([like, like, like])
    if status:
        query += " AND s.status = ?"
        params.append(status)
    if program_id:
        query += " AND s.program_id = ?"
        params.append(program_id)

    query += " ORDER BY s.full_name"

    try:
        conn = get_connection()
        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_all_students error: %s", exc)
        raise


def get_student_by_id(student_id: int) -> Optional[dict]:
    """Return a single student record with program name."""
    try:
        conn = get_connection()
        row = conn.execute(
            """SELECT s.*, p.name AS program_name
               FROM students s
               LEFT JOIN programs p ON s.program_id = p.id
               WHERE s.id = ?""",
            (student_id,),
        ).fetchone()
        conn.close()
        return _row_to_dict(row)
    except Exception as exc:
        logger.error("get_student_by_id(%s) error: %s", student_id, exc)
        raise


def get_student_by_reg_no(reg_no: str) -> Optional[dict]:
    """Lookup by registration number (used for duplicate checks)."""
    try:
        conn = get_connection()
        row = conn.execute(
            "SELECT * FROM students WHERE reg_no = ?", (reg_no,)
        ).fetchone()
        conn.close()
        return _row_to_dict(row)
    except Exception as exc:
        logger.error("get_student_by_reg_no(%s) error: %s", reg_no, exc)
        raise


# ─── Write ───────────────────────────────────────────────────────────────────

def create_student(data: dict) -> int:
    """Insert a new student. Returns new row id."""
    try:
        conn = get_connection()
        cursor = conn.execute(
            """INSERT INTO students
               (reg_no, full_name, dob, gender, phone, email,
                program_id, year_of_study, status)
               VALUES (?,?,?,?,?,?,?,?,?)""",
            (
                data["reg_no"],
                data["full_name"],
                data.get("dob"),
                data.get("gender"),
                data.get("phone"),
                data.get("email"),
                data.get("program_id"),
                data.get("year_of_study", 1),
                data.get("status", "active"),
            ),
        )
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()
        return new_id
    except Exception as exc:
        logger.error("create_student error: %s", exc)
        raise


def update_student(student_id: int, data: dict) -> bool:
    """Update student fields. Returns True if a row was modified."""
    try:
        conn = get_connection()
        cursor = conn.execute(
            """UPDATE students SET
               reg_no=?, full_name=?, dob=?, gender=?, phone=?, email=?,
               program_id=?, year_of_study=?, status=?
               WHERE id=?""",
            (
                data["reg_no"],
                data["full_name"],
                data.get("dob"),
                data.get("gender"),
                data.get("phone"),
                data.get("email"),
                data.get("program_id"),
                data.get("year_of_study", 1),
                data.get("status", "active"),
                student_id,
            ),
        )
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("update_student(%s) error: %s", student_id, exc)
        raise


def delete_student(student_id: int) -> bool:
    """Hard-delete a student. Cascades to enrollments, grades, fees."""
    try:
        conn = get_connection()
        cursor = conn.execute("DELETE FROM students WHERE id=?", (student_id,))
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("delete_student(%s) error: %s", student_id, exc)
        raise


# ─── Programs ────────────────────────────────────────────────────────────────

def get_all_programs() -> list[dict]:
    """Return all programs for dropdowns."""
    try:
        conn = get_connection()
        rows = conn.execute("SELECT * FROM programs ORDER BY name").fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_all_programs error: %s", exc)
        raise


def create_program(data: dict) -> int:
    try:
        conn = get_connection()
        cursor = conn.execute(
            "INSERT INTO programs (name, department, duration_years) VALUES (?,?,?)",
            (data["name"], data["department"], data.get("duration_years", 4)),
        )
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()
        return new_id
    except Exception as exc:
        logger.error("create_program error: %s", exc)
        raise


def update_program(program_id: int, data: dict) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute(
            "UPDATE programs SET name=?, department=?, duration_years=? WHERE id=?",
            (data["name"], data["department"], data.get("duration_years", 4), program_id),
        )
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("update_program(%s) error: %s", program_id, exc)
        raise


def delete_program(program_id: int) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute("DELETE FROM programs WHERE id=?", (program_id,))
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("delete_program(%s) error: %s", program_id, exc)
        raise


# ─── Users ───────────────────────────────────────────────────────────────────

def get_all_users() -> list[dict]:
    try:
        conn = get_connection()
        rows = conn.execute(
            "SELECT id, username, role, full_name, student_id FROM users ORDER BY full_name"
        ).fetchall()
        conn.close()
        return [_row_to_dict(r) for r in rows]
    except Exception as exc:
        logger.error("get_all_users error: %s", exc)
        raise


def get_user_by_username(username: str) -> Optional[dict]:
    try:
        conn = get_connection()
        row = conn.execute(
            "SELECT * FROM users WHERE username=?", (username,)
        ).fetchone()
        conn.close()
        return _row_to_dict(row)
    except Exception as exc:
        logger.error("get_user_by_username(%s) error: %s", username, exc)
        raise


def create_user(data: dict) -> int:
    import bcrypt
    pw_hash = bcrypt.hashpw(data["password"].encode(), bcrypt.gensalt()).decode()
    try:
        conn = get_connection()
        cursor = conn.execute(
            "INSERT INTO users (username, password_hash, role, full_name, student_id) VALUES (?,?,?,?,?)",
            (data["username"], pw_hash, data["role"], data["full_name"], data.get("student_id")),
        )
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()
        return new_id
    except Exception as exc:
        logger.error("create_user error: %s", exc)
        raise


def update_user(user_id: int, data: dict) -> bool:
    import bcrypt
    try:
        conn = get_connection()
        if data.get("password"):
            pw_hash = bcrypt.hashpw(data["password"].encode(), bcrypt.gensalt()).decode()
            cursor = conn.execute(
                "UPDATE users SET username=?, password_hash=?, role=?, full_name=?, student_id=? WHERE id=?",
                (data["username"], pw_hash, data["role"], data["full_name"], data.get("student_id"), user_id),
            )
        else:
            cursor = conn.execute(
                "UPDATE users SET username=?, role=?, full_name=?, student_id=? WHERE id=?",
                (data["username"], data["role"], data["full_name"], data.get("student_id"), user_id),
            )
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("update_user(%s) error: %s", user_id, exc)
        raise


def delete_user(user_id: int) -> bool:
    try:
        conn = get_connection()
        cursor = conn.execute("DELETE FROM users WHERE id=?", (user_id,))
        conn.commit()
        affected = cursor.rowcount
        conn.close()
        return affected > 0
    except Exception as exc:
        logger.error("delete_user(%s) error: %s", user_id, exc)
        raise


