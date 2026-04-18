# Educore Lite: Software User Manual

## 1. Introduction

Educore Lite is a comprehensive College Management System designed to handle student admissions, academic progress tracking, fee management, and reporting. This manual provides a detailed walkthrough of all software modules and functionality.

---

## 2. Navigation & Interface

The application features a sleek, sidebar-driven navigation layout:
- **Dashboard**: High-level system statistics (Active Students, Total Collections, Arrears).
- **Security Check**: Role-based views (different users see different navigation markers).
- **Search Everywhere**: Global search filters in each module (Student ID, Name, Course).

---

## 3. Core Modules & Functionality

### i) Dashboard
- **Real-time Stats**: Instantly see how many students are active, graduated, or deferred.
- **Financial Pulse**: Track total expected fees vs. payments collected.
- **Quick Links**: Access frequently used reports directly from the dashboard.

### ii) Student Management
The core of educore Lite focuses on the lifecycle of a student:
- **Admission**: Capture full student biodata (Name, DOB, Gender, Phone, Email).
- **Programs**: Link students to academic programs (e.g., BSc IT, Diploma in Accounting).
- **Status Tracking**: Transition students from **Active** to **Deferred** (temporary leave) or **Graduated**.
- **Search**: Advanced filtering by registration number or name.

### iv) Academic Hub (Courses & Programs)
- **Course Catalog**: Register courses with unique codes, titles, and credit weights (e.g., CS101 - Intro to CS, 3 Credits).
- **Programs**: Group related courses into educational programs.
- **Academic Hierarchy**: Track course offerings by Year and Semester.

### v) Examination & Grading
- **Lecturer Portal**: Dedicated interface for lecturers to enter student marks.
- **Standard Grading**: Supports a standard 4.0 GPA scale (A, B, C, D, E).
- **Marks Breakdown**: Split entry for CAT (Continuous Assessment Test) and Final Exams.
- **Automated Calculations**: The system automatically calculates total marks and assigns grades based on pre-defined thresholds.

### vi) Finance & Fee Management
Robust financial tracking for college operations:
- **Fee Structures**: Define amount due for each student per semester.
- **Payment Recording**: Log payments with date, amount, and method (Cash, Bank, M-Pesa).
- **Balance Tracking**: Automated balance calculations showing current arrears.
- **Transaction History**: Full audit trail of all payments made by a student.

### vii) Reporting Engine
Generate high-fidelity PDF documents using the ReportLab engine:
- **Student Transcripts**: Official academic record for a student with GPA calculation.
- **Class Lists**: List of students enrolled in a specific course for the academic year.
- **Fee Statements**: Detailed financial breakdown for an individual student.
- **Defaulters List**: Identify students with outstanding balances for better collection management.

---

## 4. User Roles & Permissions (RBAC)

educore Lite implements strict **Role-Based Access Control**:
- **Admin**: Full oversight. Can manage users, edit all data, and generate all reports.
- **Staff**: General operations (Students, Courses, Fees) with restricted user-management access.
- **Lecturer**: Restricted to grade entry for their assigned courses.
- **Viewer**: Read-only global access (e.g., for auditors or external managers).
- **Student**: Self-portal access (Waitlist functionality: viewing transcripts and fee statements).

---

## 5. System Maintenance

### Backups
- The built-in **Database Backup** tool (available to Admins) allows exporting the entire `educore.db` for safe storage.

### Security
- Passwords are salted and hashed using **bcrypt**.
- Sessions are maintained securely within the Electron context.

---

Developed by **Benjamin Mapesa** as a learning project exploring Electron desktop application development and Flask backend architecture.


