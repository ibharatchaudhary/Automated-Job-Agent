import os
import io
import json
import datetime
import urllib.request
import urllib.parse
import secrets
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Header, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import PyPDF2
import docx
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Import SQLite database manager
import db

# Import our AI functions
try:
  from backend.ai_engine import (
    parse_resume_ai,
    analyze_ats_gaps,
    generate_interview_questions,
    evaluate_interview_answer
  )
except ImportError:
  from ai_engine import (
    parse_resume_ai,
    analyze_ats_gaps,
    generate_interview_questions,
    evaluate_interview_answer
  )

app = FastAPI(title="Job Search Agent API")

# Enable CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this to your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Text extraction helpers
def extract_text_from_pdf(file_bytes: bytes) -> str:
    try:
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
        text = ""
        for page in pdf_reader.pages:
            page_text = page.extract_text() or ""
            text += page_text
        return text
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse PDF: {str(e)}")

def extract_text_from_docx(file_bytes: bytes) -> str:
    try:
        doc = docx.Document(io.BytesIO(file_bytes))
        text = "\n".join([para.text for para in doc.paragraphs])
        return text
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse DOCX: {str(e)}")

# Models
class MatchRequest(BaseModel):
  skills: List[str]
  job_description: str
  job_title: str

class OptimizeRequest(BaseModel):
  skills: List[str]
  job_title: str
  job_description: str

class QuestionsRequest(BaseModel):
  job_title: str
  job_description: str
  skills: List[str]

class FeedbackRequest(BaseModel):
  question: str
  user_answer: str

class JobSearchRequest(BaseModel):
  q: Optional[str] = None
  location: Optional[str] = None
  experience_level: Optional[str] = None
  skills: Optional[List[str]] = None
  min_match_score: Optional[int] = None
  only_matching_skills: Optional[bool] = None

class JobStatusRequest(BaseModel):
  job_id: str
  status: str
  job_data: Dict[str, Any]

# Auth models
class SignupRequest(BaseModel):
    email: str
    name: str
    password: str

class LoginRequest(BaseModel):
    email: str
    password: str

class GoogleAuthRequest(BaseModel):
    code: str

class ResumeSaveRequest(BaseModel):
    parsed_resume: Dict[str, Any]

# Helper to verify session token via Authorization header
async def get_current_user(authorization: Optional[str] = Header(None)) -> Optional[Dict[str, Any]]:
    if not authorization:
        return None
    parts = authorization.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    token = parts[1]
    return db.get_user_by_session(token)

def check_skill_overlap(job_skill: str, user_skills: List[str]) -> bool:
  js = job_skill.lower().strip()
  for us in user_skills:
    us_clean = us.lower().strip()
    if js == us_clean:
      return True
    if len(js) >= 3 and len(us_clean) >= 3:
      if js in us_clean or us_clean in js:
        return True
    if (js == "js" and us_clean == "javascript") or (js == "javascript" and us_clean == "js"):
      return True
  return False

# ================= AUTH ENDPOINTS =================

@app.post("/api/auth/signup")
def signup(request: SignupRequest):
    email_clean = request.email.lower().strip()
    user_exists = db.get_user_by_email(email_clean)
    if user_exists:
        raise HTTPException(status_code=400, detail="Account with this email already exists.")
    
    user_id = db.create_user(email=email_clean, name=request.name, password=request.password)
    if not user_id:
        raise HTTPException(status_code=500, detail="Failed to create user account.")
    
    token = db.create_session(user_id)
    return {"success": True, "token": token, "user": {"email": email_clean, "name": request.name}}

@app.post("/api/auth/login")
def login(request: LoginRequest):
    email_clean = request.email.lower().strip()
    user = db.get_user_by_email(email_clean)
    if not user or not user.get("password_hash"):
        raise HTTPException(status_code=400, detail="Invalid email or password.")
        
    if not db.verify_password(request.password, user["password_hash"]):
        raise HTTPException(status_code=400, detail="Invalid email or password.")
        
    token = db.create_session(user["id"])
    return {"success": True, "token": token, "user": {"email": user["email"], "name": user["name"]}}

@app.post("/api/auth/google")
def google_auth(request: GoogleAuthRequest):
    token_url = "https://oauth2.googleapis.com/token"
    client_id = os.getenv("GOOGLE_CLIENT_ID")
    client_secret = os.getenv("GOOGLE_CLIENT_SECRET")
    redirect_uri = "http://localhost:5173" # Must match Google Cloud Console Redirect URI
    
    data = urllib.parse.urlencode({
        "code": request.code,
        "client_id": client_id,
        "client_secret": client_secret,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code"
    }).encode("utf-8")
    
    req = urllib.request.Request(
        token_url, 
        data=data, 
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    
    try:
        with urllib.request.urlopen(req) as res:
            tokens = json.loads(res.read().decode())
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to trade authorization code: {str(e)}")
        
    access_token = tokens.get("access_token")
    if not access_token:
        raise HTTPException(status_code=400, detail="No access token returned from Google.")
        
    # Request user profile
    userinfo_url = f"https://www.googleapis.com/oauth2/v3/userinfo?access_token={access_token}"
    try:
        with urllib.request.urlopen(userinfo_url) as res:
            profile = json.loads(res.read().decode())
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to fetch user profile: {str(e)}")
        
    google_sub = profile.get("sub")
    email = profile.get("email")
    name = profile.get("name", email)
    
    if not email or not google_sub:
        raise HTTPException(status_code=400, detail="Invalid profile returned from Google.")
        
    email_clean = email.lower().strip()
    user = db.get_user_by_google_sub(google_sub)
    if not user:
        user = db.get_user_by_email(email_clean)
        if user:
            # Sync standard account with Google Sub
            conn = db.get_db_connection()
            cursor = conn.cursor()
            cursor.execute("UPDATE users SET google_sub = ? WHERE id = ?", (google_sub, user["id"]))
            conn.commit()
            conn.close()
        else:
            # Create a new user profile
            user_id = db.create_user(email=email_clean, name=name, google_sub=google_sub)
            if not user_id:
                raise HTTPException(status_code=500, detail="Failed to create user account.")
            user = db.get_user_by_id(user_id)
            
    token = db.create_session(user["id"])
    return {"success": True, "token": token, "user": {"email": user["email"], "name": user["name"]}}

@app.post("/api/auth/logout")
def logout(authorization: Optional[str] = Header(None)):
    if authorization:
        parts = authorization.split()
        if len(parts) == 2 and parts[0].lower() == "bearer":
            db.delete_session(parts[1])
    return {"success": True}

@app.get("/api/auth/me")
async def get_me(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    # Retrieve parsed resume if any
    saved_resume = db.get_resume(user["id"])
    return {
        "success": True,
        "user": {
            "email": user["email"],
            "name": user["name"]
        },
        "resume": saved_resume
    }

@app.post("/api/resume/save")
async def save_user_resume(request: ResumeSaveRequest, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    db.save_resume(user["id"], request.parsed_resume)
    return {"success": True}

# ================= JOB ENDPOINTS =================

CACHE_FILE = os.path.join(os.path.dirname(__file__), "data", "jsearch_cache.json")

def get_cached_jobs(query_key: str) -> Optional[List[Dict[str, Any]]]:
    try:
        if os.path.exists(CACHE_FILE):
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                cache = json.load(f)
            if query_key in cache:
                cached_time = datetime.datetime.fromisoformat(cache[query_key]["timestamp"])
                # Cache valid for 12 hours
                if datetime.datetime.now() - cached_time < datetime.timedelta(hours=12):
                    return cache[query_key]["jobs"]
    except Exception:
        pass
    return None

def save_to_cache(query_key: str, jobs: List[Dict[str, Any]]):
    try:
        cache = {}
        if os.path.exists(CACHE_FILE):
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                cache = json.load(f)
        cache[query_key] = {
            "timestamp": datetime.datetime.now().isoformat(),
            "jobs": jobs
        }
        os.makedirs(os.path.dirname(CACHE_FILE), exist_ok=True)
        with open(CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(cache, f, indent=2)
    except Exception:
        pass

def fetch_live_jsearch_jobs(q: str, location: str, experience_level: str) -> List[Dict[str, Any]]:
    jsearch_key = os.getenv("RAPIDAPI_JSEARCH_KEY")
    if not jsearch_key:
        return []

    # Construct search query
    query_parts = []
    if q:
        query_parts.append(q)
    else:
        query_parts.append("Developer")
        
    if location:
        query_parts.append(f"in {location}")
    else:
        query_parts.append("in India")
        
    if experience_level and experience_level != "Any":
        query_parts.append(f"{experience_level} level")
        
    search_query = " ".join(query_parts)
    
    # Check cache first
    cache_key = f"{search_query.lower()}"
    cached = get_cached_jobs(cache_key)
    if cached is not None:
        return cached

    # Make call to RapidAPI JSearch
    jsearch_url = f"https://jsearch.p.rapidapi.com/search?query={urllib.parse.quote(search_query)}&num_pages=1"
    req = urllib.request.Request(
        jsearch_url,
        headers={
            "x-rapidapi-key": jsearch_key,
            "x-rapidapi-host": "jsearch.p.rapidapi.com"
        }
    )
    
    try:
        with urllib.request.urlopen(req) as res:
            res_data = json.loads(res.read().decode())
            if res_data.get("status") == "OK" and "data" in res_data:
                jsearch_list = res_data["data"]
            else:
                return []
    except Exception as e:
        print(f"JSearch API call failed: {e}")
        return []

    # Map listings
    mapped_jobs = []
    for idx, job in enumerate(jsearch_list):
        job_id = job.get("job_id", f"live-{idx}-{secrets.token_hex(4)}")
        
        # Location mapping
        city = job.get("job_city")
        country = job.get("job_country")
        location_str = f"{city}, {country}" if city and country else (city or country or "Remote")
        
        # Salary range mapping
        min_sal = job.get("job_min_salary")
        max_sal = job.get("job_max_salary")
        currency = job.get("job_salary_currency") or "INR"
        period = (job.get("job_salary_period") or "year").lower()
        if min_sal and max_sal:
            sym = "₹" if currency == "INR" else ("$" if currency == "USD" else f"{currency} ")
            salary_range = f"{sym}{min_sal:,} - {sym}{max_sal:,} / {period}"
        else:
            salary_range = "Competitive Salary"
            
        # Experience level mapping
        job_title = job.get("job_title", "Software Developer")
        title_lower = job_title.lower()
        if "senior" in title_lower or "sr" in title_lower or "lead" in title_lower:
            exp = "Senior"
        elif "junior" in title_lower or "jr" in title_lower or "intern" in title_lower or "entry" in title_lower:
            exp = "Junior" if "intern" not in title_lower else "Internship"
        else:
            exp = "Mid"
            
        # Parse skills dynamically from description
        desc = job.get("job_description", "")
        desc_lower = desc.lower()
        common_skills = [
            "React", "JavaScript", "HTML", "CSS", "Python", "SQL", "Node.js", "Express", 
            "MongoDB", "AWS", "Docker", "Kubernetes", "Git", "Flutter", "Dart", "Firebase", 
            "Django", "FastAPI", "PostgreSQL", "Java", "Spring Boot", "Kafka", "Selenium", 
            "TypeScript", "Tailwind CSS", "Redux", "Angular", "Vue", "C++", "C#", "Linux", 
            "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "NLP", "Pandas", 
            "Tableau", "PowerBI"
        ]
        detected_skills = []
        for skill in common_skills:
            if skill.lower() in desc_lower:
                detected_skills.append(skill)
                
        if not detected_skills:
            if "react" in title_lower:
                detected_skills = ["React", "JavaScript"]
            elif "python" in title_lower:
                detected_skills = ["Python"]
            elif "java" in title_lower:
                detected_skills = ["Java"]
            else:
                detected_skills = ["JavaScript", "HTML"]
                
        # Calculate relative post time
        posted_at_str = job.get("job_posted_at_datetime_utc")
        posted_relative = "Posted recently"
        if posted_at_str:
            try:
                # Standardize ISO datetime format
                if posted_at_str.endswith("Z"):
                    posted_at_str = posted_at_str[:-1] + "+00:00"
                posted_date = datetime.datetime.fromisoformat(posted_at_str)
                now_utc = datetime.datetime.now(datetime.timezone.utc)
                diff = now_utc - posted_date
                if diff.days > 0:
                    posted_relative = f"Posted {diff.days} day{'s' if diff.days > 1 else ''} ago"
                else:
                    hours = int(diff.seconds / 3600)
                    if hours > 0:
                        posted_relative = f"Posted {hours} hour{'s' if hours > 1 else ''} ago"
                    else:
                        posted_relative = "Posted just now"
            except Exception:
                pass

        mapped_jobs.append({
            "id": job_id,
            "title": job_title,
            "company_name": job.get("employer_name", "Confidential"),
            "location": location_str,
            "experience_level": exp,
            "skills": detected_skills,
            "description": desc,
            "salary_range": salary_range,
            "share_link": job.get("job_apply_link", "https://google.com/search?q=" + urllib.parse.quote(job_title)),
            "posted_at": posted_relative
        })

    # Save to cache
    save_to_cache(cache_key, mapped_jobs)
    return mapped_jobs

@app.post("/api/parse")
async def parse_resume(file: UploadFile = File(...), authorization: Optional[str] = Header(None)):
  """
  Accepts PDF/DOCX file, extracts plain text, and runs the resume parser.
  """
  file_bytes = await file.read()
  filename = file.filename.lower()

  if filename.endswith(".pdf"):
    raw_text = extract_text_from_pdf(file_bytes)
  elif filename.endswith(".docx"):
    raw_text = extract_text_from_docx(file_bytes)
  else:
    raise HTTPException(status_code=400, detail="Unsupported file format. Please upload PDF or DOCX.")

  if not raw_text or not raw_text.strip():
    raise HTTPException(status_code=400, detail="The uploaded file appears to be empty or unreadable.")

  parsed_info = parse_resume_ai(raw_text)
  
  # Auto-save resume if user is authenticated
  user = await get_current_user(authorization)
  if user:
      db.save_resume(user["id"], parsed_info)
      
  return {
    "success": True,
    "raw_text_length": len(raw_text),
    "data": parsed_info
  }

@app.post("/api/jobs/search")
def search_jobs(request: JobSearchRequest):
  """
  Retrieves filtered job listings (live API with local cache) and calculates match scores.
  """
  jobs = fetch_live_jsearch_jobs(request.q, request.location, request.experience_level)
  
  # Fallback to local jobs.json database if live fetch fails or no API key configured
  if not jobs:
      fallback_file = os.path.join(os.path.dirname(__file__), "data", "jobs.json")
      try:
          with open(fallback_file, "r", encoding="utf-8") as f:
              jobs = json.load(f)
              for j in jobs:
                  j["posted_at"] = j.get("posted_at", "Posted 2 days ago")
      except Exception:
          jobs = []

  filtered_jobs = jobs

  # Apply client-side location & level filter on fallback databases if needed
  if request.location:
    loc = request.location.lower()
    filtered_jobs = [j for j in filtered_jobs if loc in j["location"].lower()]

  if request.experience_level and request.experience_level != "Any":
    exp = request.experience_level.lower()
    filtered_jobs = [j for j in filtered_jobs if j["experience_level"].lower() == exp]

  # Calculate local skill overlap match score
  user_skills = [s.lower().strip() for s in (request.skills or [])]
  scored_jobs = []

  for job in filtered_jobs:
    job_skills = [s.lower().strip() for s in job.get("skills", [])]
    matching = []
    
    for s in job.get("skills", []):
      if check_skill_overlap(s, user_skills):
        matching.append(s)

    overlap_score = 0
    if len(job_skills) > 0:
      overlap_score = int((len(matching) / len(job_skills)) * 100)
    else:
      desc = job["description"].lower()
      matching = [s for s in (request.skills or []) if s.lower().strip() in desc]
      if len(request.skills or []) > 0:
        overlap_score = int((len(matching) / len(request.skills)) * 100)

    job_copy = job.copy()
    job_copy["match_score"] = max(min(overlap_score, 100), 10)
    job_copy["matching_skills"] = matching
    job_copy["missing_skills"] = [s for s in job.get("skills", []) if s not in matching]
    
    scored_jobs.append(job_copy)

  # Apply Personalized score & overlap filters (only if user_skills is not empty)
  if request.skills and len(request.skills) > 0:
    if request.only_matching_skills:
      scored_jobs = [j for j in scored_jobs if len(j["matching_skills"]) > 0]

    if request.min_match_score is not None:
      scored_jobs = [j for j in scored_jobs if j["match_score"] >= request.min_match_score]

  # Sort by match score descending
  scored_jobs.sort(key=lambda x: x["match_score"], reverse=True)
  return scored_jobs

@app.post("/api/match-score")
def calculate_local_match(request: MatchRequest):
    candidate_skills = [s.lower().strip() for s in request.skills]
    job_text = (request.job_title + " " + request.job_description).lower()
    
    if not candidate_skills or not job_text:
        return {"match_score": 0, "matching_skills": [], "missing_skills": []}

    matching = []
    missing = []
    
    for skill in request.skills:
        skill_clean = skill.lower().strip()
        if skill_clean in job_text:
            matching.append(skill)
        else:
            missing.append(skill)

    overlap_score = 0
    if len(request.skills) > 0:
        overlap_score = int((len(matching) / len(request.skills)) * 100)

    match_score = max(min(overlap_score, 100), 10)

    return {
        "match_score": match_score,
        "matching_skills": matching,
        "missing_skills": missing
    }

@app.post("/api/ats-optimize")
def ats_optimize(request: OptimizeRequest):
    analysis = analyze_ats_gaps(request.skills, request.job_title, request.job_description)
    return analysis

@app.post("/api/interview/questions")
def get_interview_questions(request: QuestionsRequest):
    questions = generate_interview_questions(request.job_title, request.job_description, request.skills)
    return questions

@app.post("/api/interview/feedback")
def evaluate_answer(request: FeedbackRequest):
    feedback = evaluate_interview_answer(request.question, request.user_answer)
    return feedback

@app.post("/api/jobs/status")
async def set_job_status(request: JobStatusRequest, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Please sign in to save jobs.")
        
    success = db.record_job_status(
        user_id=user["id"],
        job_id=request.job_id,
        status=request.status,
        job_data=request.job_data
    )
    if not success:
        raise HTTPException(status_code=500, detail="Failed to save job status.")
    return {"success": True, "message": f"Job marked as {request.status}!"}

@app.get("/api/jobs/saved")
async def get_saved_jobs_route(status: str = "applied", authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    if not user:
        return []
    return db.get_jobs_by_status(user["id"], status)

@app.get("/api/jobs/statuses")
async def get_all_job_statuses_route(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    if not user:
        return {}
    return db.get_all_job_statuses(user["id"])

if __name__ == "__main__":
    import uvicorn
    # Make sure DB schema is setup
    db.init_db()
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
