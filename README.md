# Educore Lite: College Management System

This is my practice project built to learn **Electron for Desktop Applications** and **Flask Backend Development**. This is a functional ERP system for managing college operations, demonstrating key concepts in full-stack development.

## What I've Implemented

- **Desktop Application** using Electron with IPC communication between main and renderer processes
- **RESTful API Backend** with Flask, featuring CORS, authentication, and role-based access control
- **Data Persistence** with SQLite3 WAL mode for concurrent access
- **Complete CRUD Operations** for students, courses, grades, fees, and reports
- **PDF Report Generation** using ReportLab for academic reports and transcripts
- **Modern UI** with vanilla JavaScript and CSS, featuring dashboard, user management, and academic management modules
- **Database Seeding** with sample data and automated initialization on first run
- **Security Features** including password hashing with bcrypt and user authentication

---

## App Screenshots

<div style="display: flex; flex-wrap: wrap; gap: 10px;">

<img src="images/login_page.png" width="300"/>
<img src="images/admin_dashboard.png" width="300"/>
<img src="images/fee_management.png" width="300"/>
<img src="images/reports.png" width="350"/>
<img src="images/student_profile.png" width="600"/>

</div>

---

## System Overview

- **Frontend**: Vanilla HTML5, CSS3, ES6+ JavaScript.
- **Backend**: Python 3.10+ / Flask API.
- **Desktop Shell**: Electron JS.
- **Database**: SQLite3 (with WAL mode enabled for concurrency).
- **Reports**: Dynamic PDF generation using ReportLab.

---

<!--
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

-->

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
- [Software User Manual](documentation/SOFTWARE_MANUAL.md)
- [Technical Architecture Guide](documentation/TECHNICAL_GUIDE.md)

---

Developed by **Benjamin Mapesa** as a learning project exploring Electron desktop application development and Flask backend architecture.


