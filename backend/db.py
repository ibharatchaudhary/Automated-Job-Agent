import sqlite3
import os
import hashlib
import secrets
from datetime import datetime, timedelta
import json
from typing import Optional, Dict, Any, List

DB_PATH = os.path.join(os.path.dirname(__file__), "data", "jobs_agent.db")

def get_db_connection():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Create Users Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        name TEXT,
        password_hash TEXT,
        google_sub TEXT UNIQUE,
        created_at TEXT NOT NULL
    )
    """)
    
    # Create Sessions Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
    """)
    
    # Create Resumes Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS resumes (
        user_id INTEGER PRIMARY KEY,
        parsed_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
    """)
    
    # Create Applications Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        job_id TEXT NOT NULL,
        job_title TEXT,
        company_name TEXT,
        match_score INTEGER,
        skills TEXT,
        status TEXT DEFAULT 'applied',
        full_job_data TEXT,
        applied_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        UNIQUE(user_id, job_id)
    )
    """)
    
    # Safe schema migrations for existing databases
    try:
        cursor.execute("ALTER TABLE applications ADD COLUMN status TEXT DEFAULT 'applied'")
    except sqlite3.OperationalError:
        pass
    try:
        cursor.execute("ALTER TABLE applications ADD COLUMN full_job_data TEXT")
    except sqlite3.OperationalError:
        pass
    
    conn.commit()
    conn.close()

# Password Hashing Helpers (PBKDF2)
def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 100000)
    return salt.hex() + ":" + dk.hex()

def verify_password(password: str, hashed: str) -> bool:
    try:
        salt_hex, hash_hex = hashed.split(":")
        salt = bytes.fromhex(salt_hex)
        dk = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 100000)
        return dk.hex() == hash_hex
    except Exception:
        return False

# Database API Methods
def create_user(email: str, name: str, password: Optional[str] = None, google_sub: Optional[str] = None) -> Optional[int]:
    conn = get_db_connection()
    cursor = conn.cursor()
    
    password_hash = hash_password(password) if password else None
    email_clean = email.lower().strip()
    created_at = datetime.now().isoformat()
    
    try:
        cursor.execute(
            "INSERT INTO users (email, name, password_hash, google_sub, created_at) VALUES (?, ?, ?, ?, ?)",
            (email_clean, name, password_hash, google_sub, created_at)
        )
        conn.commit()
        user_id = cursor.lastrowid
        return user_id
    except sqlite3.IntegrityError:
        return None
    finally:
        conn.close()

def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (email.lower().strip(),))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def get_user_by_google_sub(google_sub: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE google_sub = ?", (google_sub,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

# Session Management
def create_session(user_id: int) -> str:
    token = secrets.token_hex(32)
    created_at = datetime.now().isoformat()
    expires_at = (datetime.now() + timedelta(days=7)).isoformat()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token, user_id, created_at, expires_at)
    )
    conn.commit()
    conn.close()
    return token

def get_user_by_session(token: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT users.* FROM sessions 
        JOIN users ON sessions.user_id = users.id 
        WHERE sessions.token = ? AND sessions.expires_at > ?
    """, (token, datetime.now().isoformat()))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def delete_session(token: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM sessions WHERE token = ?", (token,))
    conn.commit()
    conn.close()

# Resume Persistence
def save_resume(user_id: int, parsed_data: Dict[str, Any]):
    conn = get_db_connection()
    cursor = conn.cursor()
    parsed_json = json.dumps(parsed_data)
    updated_at = datetime.now().isoformat()
    
    cursor.execute("""
        INSERT INTO resumes (user_id, parsed_json, updated_at) 
        VALUES (?, ?, ?) 
        ON CONFLICT(user_id) DO UPDATE SET parsed_json=excluded.parsed_json, updated_at=excluded.updated_at
    """, (user_id, parsed_json, updated_at))
    conn.commit()
    conn.close()

def get_resume(user_id: int) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT parsed_json FROM resumes WHERE user_id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return json.loads(row["parsed_json"])
    return None

# Job Status persistence
def record_job_status(user_id: int, job_id: str, status: str, job_data: Dict[str, Any]):
    conn = get_db_connection()
    cursor = conn.cursor()
    applied_at = datetime.now().isoformat()
    job_json = json.dumps(job_data)
    
    # Extract legacy fields
    job_title = job_data.get("title", "")
    company_name = job_data.get("company_name", "")
    match_score = job_data.get("match_score", 0)
    skills_str = json.dumps(job_data.get("skills", []))
    
    try:
        cursor.execute("""
            INSERT INTO applications (user_id, job_id, job_title, company_name, match_score, skills, status, full_job_data, applied_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, job_id) DO UPDATE SET 
                status=excluded.status,
                full_job_data=excluded.full_job_data,
                applied_at=excluded.applied_at
        """, (user_id, job_id, job_title, company_name, match_score, skills_str, status, job_json, applied_at))
        conn.commit()
        return True
    except sqlite3.Error as e:
        print(f"DB Error: {e}")
        return False
    finally:
        conn.close()

def get_jobs_by_status(user_id: int, status: str) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT full_job_data FROM applications WHERE user_id = ? AND status = ? ORDER BY applied_at DESC", (user_id, status))
    rows = cursor.fetchall()
    conn.close()
    
    jobs = []
    for r in rows:
        if r["full_job_data"]:
            try:
                jobs.append(json.loads(r["full_job_data"]))
            except Exception:
                pass
    return jobs

def get_all_job_statuses(user_id: int) -> Dict[str, str]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT job_id, status FROM applications WHERE user_id = ?", (user_id,))
    rows = cursor.fetchall()
    conn.close()
    return {r["job_id"]: r["status"] for r in rows}

# Run schema setup
init_db()
