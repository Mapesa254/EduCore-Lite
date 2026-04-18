# Educore Lite: College Management System

Educore Lite is a high-performance, modern ERP solution for small to medium-sized colleges. It leverages an Electron desktop shell, a Python Flask backend, and a local SQLite database to provide a seamless, secure, and robust management experience.

---

## System Overview

- **Frontend**: Vanilla HTML5, CSS3, ES6+ JavaScript.
- **Backend**: Python 3.10+ / Flask API.
- **Desktop Shell**: Electron JS.
- **Database**: SQLite3 (with WAL mode enabled for concurrency).
- **Reports**: Dynamic PDF generation using ReportLab.

---

## One-Click Setup (Recommended)

Educore Lite features automated bootstrap scripts that handle environment creation, dependency installation, and database initialization.

### Windows
1. Ensure [Python 3.10+](https://www.python.org/downloads/) and [Node.js](https://nodejs.org/) are installed.
2. Double-click `start.bat` in the root folder.
3. The script will:
   - Create a Python Virtual Environment (`.venv`).
   - Install all backend dependencies.
   - Install Electron/Node dependencies.
   - Initialize and seed the database if it doesn't exist.
   - Launch the application.

### Linux / macOS
1. Open terminal in the project directory.
2. Run: `chmod +x start.sh && ./start.sh`

---

## Manual Setup (Developer Mode)

If you prefer to set up the environment manually, follow these steps:

### 1. Backend Setup (Python)
Navigate to the `backend/` directory:
```bash
cd backend
python -m venv .venv
# Activate venv:
# Windows:
.venv\Scripts\activate
# Linux/macOS:
source .venv/bin/activate

# Install dependencies:
pip install -r requirements.txt

# (Optional) Initialize database manually:
python seed.py
```

### 2. Frontend Setup (Electron)
Navigate to the root directory:
```bash
npm install
```

### 3. Running the App
Start the Flask API (ensure venv is active):
```bash
cd backend
python app.py
```
In a separate terminal, start Electron:
```bash
npm start
```

---

## Dependencies

### Backend (Python)
- `flask`, `flask-cors`: API Framework.
- `bcrypt`: Password hashing and security.
- `reportlab`: PDF report generation engine.
- `sqlite3`: Core database engine (standard library).

### Frontend (Node.js)
- `electron`: Native desktop application framework.
- `lucide-static`: Modern procedural icons.

---

## Default Credentials

The system is automatically seeded with a System Administrator account on first run:
- **Username**: `admin`
- **Password**: `admin123`

---

## Documentation

For a deep dive into the software functionality and technical architecture, please refer to the `documentation/` directory:
- [Software User Manual](file:///c:/My%20Work/Coding%20Projects/ERP%20System/ERP%20Project/educore-lite/documentation/SOFTWARE_MANUAL.md)
- [Technical Architecture Guide](file:///c:/My%20Work/Coding%20Projects/ERP%20System/ERP%20Project/educore-lite/documentation/TECHNICAL_GUIDE.md)

---

Developed by **Benjamin Mapesa** as a practice project for learning Using Electron for Desktop Applications


