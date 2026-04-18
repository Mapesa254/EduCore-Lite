# Educore Lite: Technical Architecture Guide

## 1. System Architecture Overview

educore Lite follows a **multi-process architecture** typical of modern Electron-based desktop applications:

1.  **Main Process (Node.js)**: Configures the Electron window shell, handles low-level system interactions (file Dialogs, IPC), and interacts with the Chromium renderer window.
2.  **Renderer Process (Chromium)**: Executes the frontend UI logic using a Vanilla JS + CSS model for maximum performance and minimal overhead.
3.  **Backend Process (Python/Flask)**: A separate API service that handles all business logic, data persistence, and report generation.

---

## 2. Technology Stack & Frameworks

- **Electron JS (v25+)**: Cross-platform desktop shell.
- **Python (v3.10+)**: Logic engine.
- **Flask**: Micro-REST API for internal communication.
- **SQLite3**: Lightweight, single-file relational database.
- **ReportLab**: Procedural logic for styling and rendering PDF documents.
- **Lucide Icons**: Procedural SVG icon library.

---

## 3. Data Model & Database Schema

The system uses a strictly normalized SQLite schema:

- **programs**: Categories for academic courses.
- **students**: Registration, bio-data, and current status.
- **users**: RBAC (Role-Based Access Control) system with hashed passwords.
- **courses**: Master list of academic units.
- **enrollments**: Many-to-Many relationship between students and courses by year/semester.
- **grades**: Marks (CAT/Exam) tied to specific enrollment records.
- **fees & payments**: Financial ledger system with stored procedural total calculations.

---

## 4. API Endpoints Reference

The backend communicates via **REST endpoints**. All requests (except `/api/auth/login`) require a valid session (or an `X-educore-User-Id` header).

### Authentication
- `POST /api/auth/login`: Validates credentials and initializes a session.
- `GET /api/auth/me`: Verifies the current logged-in user and role.

### Records Management
- `GET/POST /api/students`: CRUD operations for student files.
- `GET/POST /api/programs`: Management of academic departments.
- `GET/POST /api/courses`: Academic unit registration.

### Finance
- `GET/POST /api/fees`: Setup of student fee structures.
- `POST /api/payments`: Record a new payment (supports Cash, Bank, M-Pesa).

### Reporting
- `GET /api/reports/transcript/<id>`: Returns a PDF transcript.
- `GET /api/reports/class-list`: Generates a course enrollment list.
- `GET /api/reports/defaulters`: Generates an arrears report.

---

## 5. Security & Session Handling

- **Password Security**: All passwords are hashed using **bcrypt** with a salt factor of 12.
- **Session Management**: Electron bridges the `file://` to `http://` gap using a custom `X-educore-User-Id` header bridge as a session fallback during development.
- **Role Guards**: Backend routes use the `@login_required` and role-specific decorators to enforce permission logic on every request.

---

## 6. Deployment & Build Process

The application is built for ease of distribution:
1.  **Backend Packaging**: The Python environment can be bundled using PyInstaller or run as a standalone service.
2.  **Frontend Packaging**: Electron Forge handles the final app bundling (.exe or .app).

---

Developed by **Benjamin Mapesa** as a learning project exploring Electron desktop application development and Flask backend architecture.



