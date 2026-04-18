"""
seed.py — Full database re-initialisation with comprehensive test data.

Test account summary (password for all non-admin: password123):
  admin          / admin123        → Administrator (full access)
  staff_finance  / password123     → Finance Officer
  viewer_audit   / password123     → Audit Supervisor (read-only)
  lect_kamau     / password123     → Dr. Kamau     (CS yr 1-2 units)
  lect_ochieng   / password123     → Dr. Ochieng   (CS yr 3-4 units)
  lect_wanjiku   / password123     → Dr. Wanjiku   (Business yr 1-2 units)
  lect_maina     / password123     → Prof. Maina   (Business yr 3-4 units)
  REG/2024/0001  / password123     → Year-1 CS student (Alice Kariuki)
  REG/2024/0002  / password123     → Year-2 Business student
  REG/2024/0003  / password123     → Year-3 CS student (high GPA)
  REG/2024/0004  / password123     → Year-4 CS student (in arrears)
"""

import os, sys, sqlite3, random, datetime
import bcrypt

# ── Wipe and recreate the database ──────────────────────────────────────────
DB_PATH = os.path.join(os.path.dirname(__file__), "educore.db")
for path in [DB_PATH, DB_PATH + "-shm", DB_PATH + "-wal"]:
    if os.path.exists(path):
        os.remove(path)

from database import get_connection, init_db
init_db()
print("🌱  Full database seed starting …\n")

# ─── Academic timeline ───────────────────────────────────────────────────────
ACADEMIC_TERMS = [
    ("2021/2022", 2),
    ("2022/2023", 1), ("2022/2023", 2),
    ("2023/2024", 1), ("2023/2024", 2),
    ("2024/2025", 1), ("2024/2025", 2),
    ("2025/2026", 1),          # ← current (index 8)
]
CURRENT_IDX = 7

def student_terms(year_of_study: int):
    """Academic terms this student has been enrolled through."""
    num_sems = (year_of_study - 1) * 2 + 1
    start    = max(0, CURRENT_IDX - num_sems + 1)
    return ACADEMIC_TERMS[start: CURRENT_IDX + 1]

# ─── Programs ────────────────────────────────────────────────────────────────
PROGRAMS = [
    ("BSc Computer Science",       "Computer Science",      4),
    ("BSc Information Technology", "Information Technology", 4),
    ("BA Business Administration", "Business",              4),
    ("BCom Accounting",            "Business",              4),
    ("BSc Economics",              "Economics",             4),
    ("BSc Mathematics",            "Mathematics",           4),
    ("BSc Nursing",                "Health Sciences",       4),
    ("BA Communication",           "Humanities",            4),
    ("BSc Civil Engineering",      "Engineering",           5),
    ("BSc Electrical Engineering", "Engineering",           5),
]

CS_PROGS = {"BSc Computer Science", "BSc Information Technology",
            "BSc Mathematics",      "BSc Civil Engineering",
            "BSc Electrical Engineering"}

CS_COURSES = [
    ("CSC101", "Introduction to Programming",   3, 1, 1),
    ("CSC102", "Computer Organisation",          3, 1, 1),
    ("CSC111", "Discrete Mathematics",           3, 1, 2),
    ("CSC112", "Data Structures",                4, 1, 2),
    ("CSC201", "Object-Oriented Programming",    4, 2, 1),
    ("CSC202", "Database Systems",               4, 2, 1),
    ("CSC211", "Algorithms & Complexity",        4, 2, 2),
    ("CSC212", "Operating Systems",              4, 2, 2),
    ("CSC301", "Software Engineering",           3, 3, 1),
    ("CSC302", "Computer Networks",              3, 3, 1),
    ("CSC311", "Web Technologies",               3, 3, 2),
    ("CSC312", "Artificial Intelligence",        3, 3, 2),
    ("CSC401", "Machine Learning",               4, 4, 1),
    ("CSC402", "Cybersecurity",                  3, 4, 1),
    ("CSC411", "Cloud Computing",                3, 4, 2),
    ("CSC412", "Capstone Project",               4, 4, 2),
]

BUS_COURSES = [
    ("BUS101", "Introduction to Business",       3, 1, 1),
    ("BUS102", "Microeconomics",                  3, 1, 1),
    ("BUS111", "Macroeconomics",                  3, 1, 2),
    ("BUS112", "Business Mathematics",            3, 1, 2),
    ("ACC201", "Financial Accounting",            4, 2, 1),
    ("MGT202", "Principles of Management",        3, 2, 1),
    ("ACC211", "Managerial Accounting",           4, 2, 2),
    ("MKT212", "Principles of Marketing",        3, 2, 2),
    ("BUS301", "Business Law",                    3, 3, 1),
    ("FIN302", "Corporate Finance",               4, 3, 1),
    ("HRM311", "Human Resource Management",       3, 3, 2),
    ("BUS312", "Business Ethics",                 3, 3, 2),
    ("MGT401", "Strategic Management",            4, 4, 1),
    ("BUS402", "Operations Management",           3, 4, 1),
    ("FIN411", "Investment Analysis",             3, 4, 2),
    ("BUS412", "Business Project",               4, 4, 2),
]

KENYAN_MALE   = ["Kamau","Ochieng","Kiprono","Mutua","Wanjala","Mwangi","Otieno",
                  "Kimutai","Njuguna","Omondi","John","Kevin","Brian","David","Victor",
                  "Felix","Dennis","Patrick","George","Simon","Timothy","Emmanuel","Collins"]
KENYAN_FEMALE = ["Wanjiku","Akinyi","Chebet","Mumbua","Nanjala","Nyambura","Achieng",
                  "Jepkorir","Njeri","Awino","Mary","Jane","Mercy","Faith","Grace",
                  "Esther","Lydiah","Nancy","Beatrice","Sharon","Caroline","Purity","Winnie"]
KENYAN_LAST   = ["Kariuki","Onyango","Kipkemoi","Muli","Wafula","Maina","Odhiambo",
                  "Kiplagat","Njoroge","Owuor","Ndungu","Omondi","Kibet","Musyoka",
                  "Simiyu","Ndegwa","Okoth","Ruto","Wambua","Wanjohi","Githae",
                  "Karanja","Kimani","Mutuku","Nzomo","Gichuki","Mwenda","Achola"]

def rand_phone():
    return f"07{random.randint(10_000_000, 99_999_999)}"

def rand_dob():
    base = datetime.date(1998, 1, 1)
    return str(base + datetime.timedelta(days=random.randrange(2556)))

def compute_grade(total):
    if total >= 70: return "A", 4.0
    if total >= 60: return "B", 3.0
    if total >= 50: return "C", 2.0
    if total >= 40: return "D", 1.0
    return "E", 0.0

# Performance profile → score ranges
PERFORMANCE = {
    "excellent": (25, 30,  60, 70),   # cat_min, cat_max, exam_min, exam_max  → mostly A
    "good":      (20, 28,  45, 68),   # → mostly B
    "average":   (15, 25,  30, 58),   # → mix of C/D
    "struggling":(8,  18,  18, 40),   # → D/E
}

def score_by_profile(profile, is_current=False):
    c_min, c_max, e_min, e_max = PERFORMANCE[profile]
    if is_current:
        e_max = max(e_min + 5, int(e_max * 0.85))   # current exams slightly lower
    cat  = round(random.uniform(c_min, c_max), 1)
    exam = round(random.uniform(e_min, e_max), 1)
    return cat, exam

conn = get_connection()
cur  = conn.cursor()
PW   = bcrypt.hashpw(b"password123", bcrypt.gensalt()).decode()

try:
    # ── 1. Programs ──────────────────────────────────────────────────────────
    print("  Programs …")
    prog_ids = {}
    for name, dept, dur in PROGRAMS:
        cur.execute(
            "INSERT INTO programs (name, department, duration_years) VALUES (?,?,?)",
            (name, dept, dur)
        )
        prog_ids[name] = cur.lastrowid

    # ── 2. Courses ───────────────────────────────────────────────────────────
    print("  Courses …")
    course_map = {}   # prog_id → [{id, year, semester, credits}]
    for prog_name, prog_id in prog_ids.items():
        templates = CS_COURSES if prog_name in CS_PROGS else BUS_COURSES
        sfx = prog_name.split()[1][:2].upper()
        course_map[prog_id] = []
        for code, title, cred, yr, sem in templates:
            cur.execute(
                "INSERT INTO courses (code,title,credits,program_id,semester,year_offered) "
                "VALUES (?,?,?,?,?,?)",
                (f"{code}{sfx}", title, cred, prog_id, sem, yr)
            )
            course_map[prog_id].append({"id": cur.lastrowid, "year": yr, "semester": sem, "credits": cred})
            
        dur = next(p[2] for p in PROGRAMS if p[0] == prog_name)
        for yr in range(1, dur + 1):
            for sem in (1, 2):
                existing = len([c for c in templates if c[3] == yr and c[4] == sem])
                for i in range(existing + 1, 7):
                    gcode = f"EL{prog_id:02d}{yr}{sem}{i}"
                    gtitle = f"Specialised Elective {yr}.{sem}.{i}"
                    cur.execute(
                        "INSERT INTO courses (code,title,credits,program_id,semester,year_offered) VALUES (?,?,?,?,?,?)",
                        (gcode, gtitle, 3, prog_id, sem, yr)
                    )
                    course_map[prog_id].append({"id": cur.lastrowid, "year": yr, "semester": sem, "credits": 3})

    # ── 3. Staff / Lecturer accounts ─────────────────────────────────────────
    print("  Staff and lecturer accounts …")
    cur.execute("INSERT INTO users (username,password_hash,role,full_name) VALUES (?,?,?,?)",
                ("staff_finance", PW, "staff",   "Finance Officer"))

    cur.execute("INSERT INTO users (username,password_hash,role,full_name) VALUES (?,?,?,?)",
                ("viewer_audit",  PW, "viewer",  "Audit Supervisor"))

    LECTURERS = [
        ("lect_kamau",   "Dr. James Kamau",    "lecturer"),
        ("lect_ochieng", "Dr. Peter Ochieng",  "lecturer"),
        ("lect_wanjiku", "Dr. Agnes Wanjiku",  "lecturer"),
        ("lect_maina",   "Prof. John Maina",   "lecturer"),
    ]
    lect_ids = {}
    for uname, fname, role in LECTURERS:
        cur.execute("INSERT INTO users (username,password_hash,role,full_name) VALUES (?,?,?,?)",
                    (uname, PW, role, fname))
        lect_ids[uname] = cur.lastrowid

    # ── 4. Assign lecturers to courses ───────────────────────────────────────
    print("  Lecturer course assignments …")
    cs_pid  = prog_ids["BSc Computer Science"]
    bus_pid = prog_ids["BA Business Administration"]
    cs_c    = course_map[cs_pid]
    bus_c   = course_map[bus_pid]

    assign = {
        "lect_kamau":   [c["id"] for c in cs_c[:8]],    # CS yr 1-2
        "lect_ochieng": [c["id"] for c in cs_c[8:]],    # CS yr 3-4
        "lect_wanjiku": [c["id"] for c in bus_c[:8]],   # Business yr 1-2
        "lect_maina":   [c["id"] for c in bus_c[8:]],   # Business yr 3-4
    }
    for uname, c_ids in assign.items():
        for cid in c_ids:
            cur.execute("INSERT OR IGNORE INTO course_lecturer (course_id,user_id) VALUES (?,?)",
                        (cid, lect_ids[uname]))

    # ── 5. Students ──────────────────────────────────────────────────────────
    print("  500 students …")

    prog_list = [(n, pid, next(p[2] for p in PROGRAMS if p[0]==n))
                 for n, pid in prog_ids.items()]

    # Explicit year distribution to guarantee all year levels are well-represented
    # 4 standard-year progs → yr 1-4 each ~50 students; 2 engineering progs → yr 1-5
    # Total ≈ 500
    YEAR_DIST = []   # list of (prog_name, prog_id, dur, year_of_study, status, perf)
    random.seed(42)  # reproducible distribution

    for prog_name, prog_id, dur in prog_list:
        n_students = 50   # 50 per program × 10 programs = 500
        yrs_available = list(range(1, dur + 1))
        per_yr = n_students // len(yrs_available)
        extra  = n_students %  len(yrs_available)

        for i, yr in enumerate(yrs_available):
            count = per_yr + (1 if i < extra else 0)
            for _ in range(count):
                # Status: 94% active, 3% deferred, 3% graduated (only yr4+)
                if yr == dur:
                    status = random.choices(["active","graduated","deferred"],
                                            weights=[0.85, 0.10, 0.05])[0]
                else:
                    status = random.choices(["active","deferred"],
                                            weights=[0.96, 0.04])[0]

                # Performance tier distribution
                perf = random.choices(
                    ["excellent","good","average","struggling"],
                    weights=[0.15, 0.40, 0.33, 0.12]
                )[0]

                YEAR_DIST.append((prog_name, prog_id, dur, yr, status, perf))

    random.shuffle(YEAR_DIST)

    # Fixed test accounts (first 4 slots)
    # We'll insert them first, then insert the rest
    TEST_STUDENTS = [
        # (full_name, gender, prog_name, yr, status, perf)
        ("Alice Kariuki",   "Female", "BSc Computer Science",       1, "active",   "excellent"),
        ("Brian Onyango",   "Male",   "BA Business Administration", 2, "active",   "average"),
        ("Carol Wanjiku",   "Female", "BSc Computer Science",       3, "active",   "excellent"),
        ("Daniel Mwangi",   "Male",   "BSc Computer Science",       4, "active",   "struggling"),
    ]

    student_records = []
    idx = 0  # running index for reg_no

    def insert_student(i, full_name, gender, prog_name, prog_id, yr, status, perf):
        reg_no = f"REG/2024/{i:04d}"
        email  = f"{full_name.split()[0].lower()}.{full_name.split()[-1].lower()}{i}@students.educore.ac.ke"
        cur.execute("""
            INSERT INTO students (reg_no,full_name,dob,gender,phone,email,program_id,year_of_study,status)
            VALUES (?,?,?,?,?,?,?,?,?)
        """, (reg_no, full_name, rand_dob(), gender, rand_phone(), email, prog_id, yr, status))
        stu_id = cur.lastrowid
        cur.execute(
            "INSERT INTO users (username,password_hash,role,full_name,student_id) VALUES (?,?,?,?,?)",
            (reg_no, PW, "student", full_name, stu_id)
        )
        return {"id": stu_id, "prog_id": prog_id, "year": yr, "status": status, "perf": perf}

    # Insert test students first
    for ts_idx, (name, gender, prog_name, yr, status, perf) in enumerate(TEST_STUDENTS, 1):
        pid = prog_ids[prog_name]
        student_records.append(insert_student(ts_idx, name, gender, prog_name, pid, yr, status, perf))

    # Insert remaining 496 regular students
    for i, (prog_name, prog_id, dur, yr, status, perf) in enumerate(YEAR_DIST[:496], len(TEST_STUDENTS) + 1):
        gender = random.choice(["Male", "Female"])
        fname  = random.choice(KENYAN_MALE if gender == "Male" else KENYAN_FEMALE)
        lname  = random.choice(KENYAN_LAST)
        name   = f"{fname} {lname}"
        student_records.append(insert_student(i, name, gender, prog_name, prog_id, yr, status, perf))

    print(f"  → {len(student_records)} students inserted")

    # ── 6. Enrollments & Grades ──────────────────────────────────────────────
    print("  Enrollments and grades …")

    for stu in student_records:
        stu_id  = stu["id"]
        prog_id = stu["prog_id"]
        perf    = stu["perf"]
        terms   = student_terms(stu["year"])

        for t_idx, (acad_yr, sem) in enumerate(terms):
            is_current   = (acad_yr, sem) == ACADEMIC_TERMS[CURRENT_IDX]
            # Which study-year level does this semester correspond to?
            study_yr_idx = t_idx // 2 + 1

            avail = [c for c in course_map.get(prog_id, [])
                     if c["semester"] == sem and c["year"] == study_yr_idx]
            if not avail:
                avail = [c for c in course_map.get(prog_id, []) if c["semester"] == sem]

            for course in avail:
                try:
                    cur.execute("""
                        INSERT INTO enrollments (student_id,course_id,academic_year,semester)
                        VALUES (?,?,?,?)
                    """, (stu_id, course["id"], acad_yr, sem))
                    enr_id = cur.lastrowid
                except sqlite3.IntegrityError:
                    continue

                # Historical terms → always graded; current → 80% graded
                if not is_current or random.random() < 0.80:
                    cat, exam = score_by_profile(perf, is_current)
                    grade, pts = compute_grade(cat + exam)
                    cur.execute("""
                        INSERT INTO grades (enrollment_id,cat_score,exam_score,grade,points)
                        VALUES (?,?,?,?,?)
                    """, (enr_id, cat, exam, grade, pts))

    # ── 7. Fees & Payments (Entire lifespan per student) ─────────────────────────
    print("  Fees and payments …")
    FEE = 65_000.0
    METHODS   = ["M-Pesa", "bank", "cash"]

    for stu in student_records:
        stu_id   = stu["id"]
        perf     = stu["perf"]
        enrolled = {(y, s) for y, s in student_terms(stu["year"])}

        for acad_yr, sem in student_terms(stu["year"]):
            if (acad_yr, sem) not in enrolled:
                continue

            try:
                cur.execute("""
                    INSERT INTO fees (student_id,academic_year,semester,amount_due,amount_paid)
                    VALUES (?,?,?,?,0)
                """, (stu_id, acad_yr, sem, FEE))
                fee_id = cur.lastrowid
            except sqlite3.IntegrityError:
                continue

            is_current = (acad_yr, sem) == ACADEMIC_TERMS[CURRENT_IDX]

            if is_current:
                w = (0.50, 0.35, 0.15) if perf in ("excellent", "good") else (0.22, 0.43, 0.35)
            else:
                w = (0.90, 0.08, 0.02) if perf in ("excellent", "good") else (0.60, 0.30, 0.10)

            scenario = random.choices(["full", "partial", "none"], weights=list(w))[0]

            if scenario == "full":
                total_paid = FEE
            elif scenario == "partial":
                total_paid = round(random.uniform(15_000, 58_000), 2)
            else:
                total_paid = 0.0

            if total_paid > 0:
                splits   = random.randint(1, 3)
                base_dys = 15 if is_current else 80
                remain   = total_paid
                for k in range(splits):
                    amt = round(remain / (splits - k), 2)
                    remain -= amt
                    method   = random.choice(METHODS)
                    ref      = f"{method[0].upper()}{random.randint(100_000, 999_999)}"
                    days_ago = random.randint(1, base_dys + 20)
                    date_str = (datetime.date.today() - datetime.timedelta(days=days_ago)).isoformat()
                    cur.execute(
                        "INSERT INTO payments (fee_id,amount,payment_date,method,reference_no) VALUES (?,?,?,?,?)",
                        (fee_id, amt, date_str, method, ref)
                    )
                cur.execute("UPDATE fees SET amount_paid=? WHERE id=?", (total_paid, fee_id))

    # ── 8. Force test student #4 (Daniel Mwangi) to be a clear arrears case ─
    stu4 = student_records[3]
    cur.execute(
        "UPDATE fees SET amount_paid=0 WHERE student_id=? AND academic_year='2025/2026'",
        (stu4["id"],)
    )
    # Ensure he has a fee record for current semester
    try:
        cur.execute(
            "INSERT INTO fees (student_id,academic_year,semester,amount_due,amount_paid) VALUES (?,?,?,?,?)",
            (stu4["id"], "2025/2026", 1, FEE, 0)
        )
    except sqlite3.IntegrityError:
        pass

    conn.commit()

    # ── Summary ──────────────────────────────────────────────────────────────
    n_stu   = cur.execute("SELECT COUNT(*) FROM students").fetchone()[0]
    n_enr   = cur.execute("SELECT COUNT(*) FROM enrollments").fetchone()[0]
    n_gr    = cur.execute("SELECT COUNT(*) FROM grades").fetchone()[0]
    n_fees  = cur.execute("SELECT COUNT(*) FROM fees").fetchone()[0]
    n_pays  = cur.execute("SELECT COUNT(*) FROM payments").fetchone()[0]
    n_arr   = cur.execute("SELECT COUNT(*) FROM fees WHERE balance>0").fetchone()[0]
    n_clr   = cur.execute("SELECT COUNT(*) FROM fees WHERE balance=0").fetchone()[0]

    print(f"\n✅  Seed complete!")
    print(f"\n   Students:   {n_stu}")
    print(f"   Enrollments:{n_enr}")
    print(f"   Grades:     {n_gr}  ({round(n_gr/n_enr*100)}% of enrollments graded)")
    print(f"   Fee records:{n_fees}  │  Cleared: {n_clr}  │  In arrears: {n_arr}")
    print(f"   Payments:   {n_pays}")

    print("\n── Test logins ──────────────────────────────────────────────────────")
    print("   admin          / admin123     → Administrator")
    print("   staff_finance  / password123  → Finance Officer")
    print("   viewer_audit   / password123  → Audit Supervisor")
    print("   lect_kamau     / password123  → Dr. Kamau   (CS yr 1-2)")
    print("   lect_ochieng   / password123  → Dr. Ochieng (CS yr 3-4)")
    print("   lect_wanjiku   / password123  → Dr. Wanjiku (Business yr 1-2)")
    print("   lect_maina     / password123  → Prof. Maina (Business yr 3-4)")
    print("   REG/2024/0001  / password123  → Alice Kariuki   (CS Yr1, high GPA)")
    print("   REG/2024/0002  / password123  → Brian Onyango   (Business Yr2, avg)")
    print("   REG/2024/0003  / password123  → Carol Wanjiku   (CS Yr3, high GPA)")
    print("   REG/2024/0004  / password123  → Daniel Mwangi   (CS Yr4, fee arrears)")

except Exception as e:
    conn.rollback()
    import traceback; traceback.print_exc()
    print(f"\n❌  Seed failed: {e}")
    sys.exit(1)
finally:
    conn.close()


