"""
app.py — Flask application factory.
Registers all blueprints, configures CORS, session, and auth routes.
Calls database.init_db() on startup.
"""

import logging
import os
import sys

import bcrypt
import tempfile
import sqlite3
from functools import wraps
from flask import Flask, jsonify, request, session, send_file, make_response
from flask_cors import CORS

from database import init_db, get_connection
from routes.students import students_bp, programs_bp, users_bp
from routes.courses  import courses_bp, enrollments_bp
from routes.grades   import grades_bp
from routes.fees     import fees_bp, payments_bp
from routes.reports  import reports_bp

# ─── Logging ─────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)

# ─── Auth Decorator ──────────────────────────────────────────────────────────

def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"error": "Not authenticated"}), 401
        return f(*args, **kwargs)
    return decorated_function


def create_app() -> Flask:
    app = Flask(__name__)

    # Session secret — in production load from env / config file
    app.secret_key = os.environ.get("educore_SECRET", "educore-dev-secret-change-me")
    
    # Session config for Electron (file:// cross-site to 127.0.0.1)
    app.config["SESSION_COOKIE_SAMESITE"] = None
    app.config["SESSION_COOKIE_SECURE"]   = False  # Required for SameSite=None on many browsers, but 127.0.0.1 is usually allowed
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    
    # @app.before_request
    # def debug_session():
    #     logger.info("Session: %s", session)

    # Allow Electron renderer (file:// or null) to reach the API
    CORS(app, supports_credentials=True, origins=["http://localhost:*", "file://", "null"])

    # ─── Auth Header Bridge ───────────────────────────────────────────────────
    @app.before_request
    def load_user_from_header():
        """
        In Electron, cookies are often blocked for file:// -> http://127.0.0.1.
        We allow a manual header X-educore-User-Id as a fallback.
        In a production app, this would be a signed JWT.
        """
        uid = request.headers.get("X-educore-User-Id")
        if uid and "user_id" not in session:
            try:
                conn = get_connection()
                row = conn.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
                conn.close()
                if row:
                    user = dict(row)
                    session["user_id"]    = user["id"]
                    session["username"]   = user["username"]
                    session["role"]       = user["role"]
                    session["full_name"]  = user["full_name"]
                    session["student_id"] = user.get("student_id")
            except Exception as exc:
                logger.error("Auth header bridge error: %s", exc)

    # ── Register blueprints ───────────────────────────────────────────────────
    for bp in [
        students_bp, programs_bp, users_bp,
        courses_bp, enrollments_bp,
        grades_bp,
        fees_bp, payments_bp,
        reports_bp,
    ]:
        app.register_blueprint(bp)

    # ── Auth routes ───────────────────────────────────────────────────────────
    @app.post("/api/auth/login")
    def login():
        try:
            data     = request.get_json(force=True)
            username = data.get("username", "").strip()
            password = data.get("password", "")
            if not username or not password:
                return jsonify({"error": "Username and password are required"}), 400

            conn = get_connection()
            row  = conn.execute(
                "SELECT * FROM users WHERE username=?", (username,)
            ).fetchone()
            conn.close()

            if not row:
                return jsonify({"error": "Invalid credentials"}), 401

            user = dict(row)
            if not bcrypt.checkpw(password.encode(), user["password_hash"].encode()):
                return jsonify({"error": "Invalid credentials"}), 401

            session["user_id"]    = user["id"]
            session["username"]   = user["username"]
            session["role"]       = user["role"]
            session["full_name"]  = user["full_name"]
            session["student_id"] = user.get("student_id")

            return jsonify({
                "data": {
                    "id":         user["id"],
                    "username":   user["username"],
                    "role":       user["role"],
                    "full_name":  user["full_name"],
                    "student_id": user.get("student_id"),
                },
                "message": "Login successful",
            })
        except Exception as exc:
            logger.error("POST /api/auth/login error: %s", exc)
            return jsonify({"error": str(exc)}), 500

    @app.post("/api/auth/logout")
    def logout():
        session.clear()
        return jsonify({"data": None, "message": "Logged out"})

    @app.get("/api/auth/me")
    def me():
        if "user_id" not in session:
            return jsonify({"error": "Not authenticated"}), 401
        return jsonify({
            "data": {
                "id":         session["user_id"],
                "username":   session["username"],
                "role":       session["role"],
                "full_name":  session["full_name"],
                "student_id": session.get("student_id"),
            },
            "message": "OK",
        })

    @app.get("/api/dashboard/stats")
    @login_required
    def dashboard_stats():
        role = session.get("role")
        try:
            conn = get_connection()
            stats = {
                "total_students":  conn.execute("SELECT COUNT(*) FROM students WHERE status='active'").fetchone()[0],
                "total_courses":   conn.execute("SELECT COUNT(*) FROM courses").fetchone()[0],
                "total_programs":  conn.execute("SELECT COUNT(*) FROM programs").fetchone()[0],
                "arrears_count":   conn.execute("SELECT COUNT(*) FROM fees WHERE balance > 0").fetchone()[0],
                "total_income":    conn.execute("SELECT COALESCE(SUM(amount_paid),0) FROM fees").fetchone()[0],
                "total_due":       conn.execute("SELECT COALESCE(SUM(amount_due),0) FROM fees").fetchone()[0],
                "total_balance":   conn.execute("SELECT COALESCE(SUM(balance),0) FROM fees").fetchone()[0],
                "graduated":       conn.execute("SELECT COUNT(*) FROM students WHERE status='graduated'").fetchone()[0],
                "deferred":        conn.execute("SELECT COUNT(*) FROM students WHERE status='deferred'").fetchone()[0],
            }
            conn.close()
            return jsonify({"data": stats, "message": "OK"})
        except Exception as exc:
            logger.error("GET /api/dashboard/stats error: %s", exc)
            return jsonify({"error": str(exc)}), 500

    @app.get("/api/system/backup")
    @login_required
    def backup_database():
        if session.get("role") != "admin":
            return jsonify({"error": "Forbidden: admin access required"}), 403
            
        try:
            db_path = os.path.join(os.path.dirname(__file__), "educore.db")
            temp_dir = tempfile.gettempdir()
            backup_path = os.path.join(temp_dir, "educore_backup.db")
            
            # Safely create a backup using SQLite's backup API (avoids WAL issues)
            src = sqlite3.connect(db_path)
            dst = sqlite3.connect(backup_path)
            with dst:
                src.backup(dst)
            dst.close()
            src.close()
            
            return send_file(backup_path, as_attachment=True, download_name="educore_backup.db")
        except Exception as exc:
            logger.error("Database backup error: %s", exc)
            return jsonify({"error": str(exc)}), 500

    # ── Health check ─────────────────────────────────────────────────────────
    @app.get("/api/health")
    def health():
        return jsonify({"data": {"status": "ok"}, "message": "educore Lite API running"})

    # ── Global 404 / 405 ─────────────────────────────────────────────────────
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({"error": "Method not allowed"}), 405

    # ── Init DB ───────────────────────────────────────────────────────────────
    with app.app_context():
        init_db()
        logger.info("Flask app ready — educore Lite API")

    return app


if __name__ == "__main__":
    import os
    import sys
    import subprocess
    
    db_path = os.path.join(os.path.dirname(__file__), "educore.db")
    # Check if the database exists BEFORE calling create_app()
    # because create_app() calls init_db() which creates an empty database.
    if not os.path.exists(db_path):
        logger.info("Database not found. Running seed.py to initialize...")
        subprocess.run([sys.executable, "seed.py"], cwd=os.path.dirname(__file__))

    app = create_app()
    app.run(host="127.0.0.1", port=5000, debug=True)


