"""
database.py — SQLite connection factory and schema bootstrapper.
Calling init_db() is idempotent: all tables created with IF NOT EXISTS.
"""

import sqlite3
import logging
import os
from typing import Optional

DB_PATH: str = os.path.join(os.path.dirname(__file__), "educore.db")

logger = logging.getLogger(__name__)


def get_connection() -> sqlite3.Connection:
    """Return a new SQLite connection with WAL mode and row_factory set."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    """Create all tables on first run. Safe to call on every startup."""
    ddl = """
    CREATE TABLE IF NOT EXISTS programs (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        name            TEXT    NOT NULL UNIQUE,
        department      TEXT    NOT NULL,
        duration_years  INTEGER NOT NULL DEFAULT 4
    );

    CREATE TABLE IF NOT EXISTS students (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        reg_no          TEXT    NOT NULL UNIQUE,
        full_name       TEXT    NOT NULL,
        dob             TEXT,
        gender          TEXT    CHECK(gender IN ('Male','Female','Other')),
        phone           TEXT,
        email           TEXT,
        program_id      INTEGER REFERENCES programs(id) ON DELETE SET NULL,
        year_of_study   INTEGER NOT NULL DEFAULT 1,
        status          TEXT    NOT NULL DEFAULT 'active'
                                CHECK(status IN ('active','deferred','graduated'))
    );

    CREATE TABLE IF NOT EXISTS users (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        username    TEXT    NOT NULL UNIQUE,
        password_hash TEXT  NOT NULL,
        role        TEXT    NOT NULL DEFAULT 'viewer'
                            CHECK(role IN ('admin','staff','lecturer','viewer','student')),
        full_name   TEXT    NOT NULL,
        student_id  INTEGER REFERENCES students(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS course_lecturer (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        user_id   INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
        UNIQUE(course_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS courses (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        code         TEXT    NOT NULL UNIQUE,
        title        TEXT    NOT NULL,
        credits      INTEGER NOT NULL DEFAULT 3,
        program_id   INTEGER REFERENCES programs(id) ON DELETE SET NULL,
        semester     INTEGER NOT NULL DEFAULT 1 CHECK(semester IN (1,2)),
        year_offered INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS enrollments (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id    INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        course_id     INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        academic_year TEXT    NOT NULL,
        semester      INTEGER NOT NULL CHECK(semester IN (1,2)),
        UNIQUE(student_id, course_id, academic_year, semester)
    );

    CREATE TABLE IF NOT EXISTS grades (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        enrollment_id INTEGER NOT NULL UNIQUE REFERENCES enrollments(id) ON DELETE CASCADE,
        cat_score     REAL    CHECK(cat_score BETWEEN 0 AND 30),
        exam_score    REAL    CHECK(exam_score BETWEEN 0 AND 70),
        total         REAL    GENERATED ALWAYS AS (COALESCE(cat_score,0)+COALESCE(exam_score,0)) STORED,
        grade         TEXT    CHECK(grade IN ('A','B','C','D','E')),
        points        REAL    CHECK(points BETWEEN 0.0 AND 4.0)
    );

    CREATE TABLE IF NOT EXISTS fees (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id    INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        academic_year TEXT    NOT NULL,
        semester      INTEGER NOT NULL CHECK(semester IN (1,2)),
        amount_due    REAL    NOT NULL DEFAULT 0,
        amount_paid   REAL    NOT NULL DEFAULT 0,
        balance       REAL    GENERATED ALWAYS AS (amount_due - amount_paid) STORED,
        UNIQUE(student_id, academic_year, semester)
    );

    CREATE TABLE IF NOT EXISTS payments (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        fee_id       INTEGER NOT NULL REFERENCES fees(id) ON DELETE CASCADE,
        amount       REAL    NOT NULL,
        payment_date TEXT    NOT NULL,
        method       TEXT    NOT NULL CHECK(method IN ('cash','bank','M-Pesa')),
        reference_no TEXT
    );
    """
    try:
        conn = get_connection()
        conn.executescript(ddl)
        conn.commit()
        _seed_default_admin(conn)
        conn.close()
        logger.info("Database initialised successfully at %s", DB_PATH)
    except Exception as exc:
        logger.error("Failed to initialise database: %s", exc)
        raise


def _seed_default_admin(conn: sqlite3.Connection) -> None:
    """Insert a default admin user if no users exist yet."""
    import bcrypt  # local import to avoid circular issues at module load

    row = conn.execute("SELECT COUNT(*) FROM users").fetchone()
    if row[0] == 0:
        pw_hash = bcrypt.hashpw(b"admin123", bcrypt.gensalt()).decode()
        conn.execute(
            "INSERT INTO users (username, password_hash, role, full_name) VALUES (?,?,?,?)",
            ("admin", pw_hash, "admin", "System Administrator"),
        )
        conn.commit()
        logger.info("Default admin user created (username=admin, password=admin123)")


