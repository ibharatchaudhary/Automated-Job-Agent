import os
import json
import re
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

# Set up preferred models
PREFERRED_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-1.5-flash"
]

def get_gemini_model(system_instruction, response_json=True):
    """
    Initializes a Gemini model using the API key from environment variables.
    Tries preferred models and falls back if errors occur.
    """
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY is not set in environment variables.")

    genai.configure(api_key=api_key)

    generation_config = {}
    if response_json:
        generation_config["response_mime_type"] = "application/json"

    last_error = None
    for model_name in PREFERRED_MODELS:
        try:
            return genai.GenerativeModel(
                model_name,
                generation_config=generation_config if generation_config else None,
                system_instruction=system_instruction
            )
        except Exception as e:
            last_error = e

    raise RuntimeError(f"Failed to initialize any Gemini model. Last error: {last_error}")

def parse_resume_ai(text):
    """
    Parses resume plain text into structured JSON.
    """
    system_instruction = (
        "You are an expert resume parsing assistant. Extract all structured information from the provided resume text. "
        "Return the output as a valid JSON object matching this schema exactly:\n"
        "{\n"
        "  \"name\": \"Full Name (string)\",\n"
        "  \"email\": \"Email address (string)\",\n"
        "  \"phone\": \"Phone number (string)\",\n"
        "  \"links\": [\"List of URL strings, e.g. GitHub, LinkedIn, portfolio\"],\n"
        "  \"skills\": [\"Cleaned professional skills as a list of strings. Extract technical, coding, tool and domain skills. Standardize them (e.g. JS -> JavaScript, Py -> Python)\"],\n"
        "  \"education\": [{\"degree\": \"Degree name\", \"institution\": \"College/Univ\", \"year\": \"Year of completion\"}],\n"
        "  \"experience\": [{\"title\": \"Job title\", \"company\": \"Company name\", \"duration\": \"Dates\", \"responsibilities\": \"Key responsibilities or projects\"}],\n"
        "  \"summary\": \"Brief professional summary or objective (string)\"\n"
        "}"
    )

    try:
        model = get_gemini_model(system_instruction, response_json=True)
        prompt = f"Parse the following resume content:\n\n{text}"
        response = model.generate_content(prompt)
        
        # Parse JSON
        return json.loads(response.text)
    except Exception as e:
        print(f"Error parsing resume via Gemini: {e}")
        # Return fallback mock structured response on error or mock run
        return get_parsing_fallback(text)

def analyze_ats_gaps(skills, job_title, job_description):
    """
    Compares resume skills against the job description and estimates match percentage + keyword gaps.
    """
    system_instruction = (
        "You are an expert ATS (Applicant Tracking System) optimizer. Analyze the candidate's skills against "
        "the job requirements and return a JSON object with this exact structure:\n"
        "{\n"
        "  \"match_score\": 75, // integer from 0 to 100 indicating how well candidate fits the JD\n"
        "  \"matching_skills\": [\"list\", \"of\", \"skills\", \"present\", \"in\", \"both\"],\n"
        "  \"missing_keywords\": [\"list\", \"of\", \"important\", \"tools/skills/concepts\", \"in\", \"JD\", \"but\", \"missing\", \"in\", \"resume\"],\n"
        "  \"action_plans\": [\"bullet point 1 on how to rewrite or highlight matching experiences\", \"bullet point 2\"]\n"
        "}"
    )

    try:
        model = get_gemini_model(system_instruction, response_json=True)
        prompt = f"""
        JOB TITLE: {job_title}
        JOB DESCRIPTION:
        {job_description}

        CANDIDATE SKILLS:
        {", ".join(skills)}
        """
        response = model.generate_content(prompt)
        return json.loads(response.text)
    except Exception as e:
        print(f"Error analyzing ATS gaps via Gemini: {e}")
        # Local keyword-overlap fallback
        return get_ats_fallback(skills, job_description)

def generate_interview_questions(job_title, job_description, candidate_skills):
    """
    Generates 3 customized interview questions based on the job requirements and candidate skills.
    """
    system_instruction = (
        "You are an experienced interviewer. Based on the job description and candidate's skills, "
        "generate exactly 3 highly relevant interview questions. Mix technical questions on their stack "
        "and scenario/behavioral questions relevant to the job context.\n"
        "Return a JSON object with this exact structure:\n"
        "{\n"
        "  \"questions\": [\n"
        "    {\"id\": 1, \"type\": \"Technical/Behavioral\", \"question\": \"Question text here\"},\n"
        "    {\"id\": 2, \"type\": \"Technical/Behavioral\", \"question\": \"Question text here\"},\n"
        "    {\"id\": 3, \"type\": \"Technical/Behavioral\", \"question\": \"Question text here\"}\n"
        "  ]\n"
        "}"
    )

    try:
        model = get_gemini_model(system_instruction, response_json=True)
        prompt = f"""
        JOB TITLE: {job_title}
        JOB DESCRIPTION: {job_description}
        CANDIDATE SKILLS: {", ".join(candidate_skills)}
        """
        response = model.generate_content(prompt)
        return json.loads(response.text)
    except Exception as e:
        print(f"Error generating interview questions via Gemini: {e}")
        return {
            "questions": [
                {"id": 1, "type": "Technical", "question": f"Can you explain your experience working with {candidate_skills[0] if candidate_skills else 'your primary stack'} and how you would apply it to this role?"},
                {"id": 2, "type": "Behavioral", "question": "Describe a challenging engineering problem you solved recently. What was the impact and what did you learn?"},
                {"id": 3, "type": "Scenario", "question": f"For this {job_title} role, how would you design a scalable solution to handle high user traffic?"}
            ]
        }

def evaluate_interview_answer(question, user_answer):
    """
    Evaluates the candidate's answer to an interview question and provides feedback + a score.
    """
    system_instruction = (
        "You are an AI Interview Coach. Grade the candidate's answer to the question. "
        "Provide constructive feedback, key missing details that would make the answer stronger, and a grade score.\n"
        "Return a JSON object with this exact structure:\n"
        "{\n"
        "  \"score\": 85, // integer from 0 to 100\n"
        "  \"verdict\": \"Excellent / Good / Average / Needs Improvement\",\n"
        "  \"feedback\": \"Paragraph of general positive feedback and encouragement.\",\n"
        "  \"missing_details\": [\"Important detail 1 they should have mentioned\", \"Important detail 2\"]\n"
        "}"
    )

    try:
        model = get_gemini_model(system_instruction, response_json=True)
        prompt = f"""
        QUESTION: {question}
        CANDIDATE ANSWER: {user_answer}
        """
        response = model.generate_content(prompt)
        return json.loads(response.text)
    except Exception as e:
        print(f"Error evaluating interview answer via Gemini: {e}")
        # Default simple evaluation
        score = min(max(int(len(user_answer.split()) * 1.5), 10), 90)
        verdict = "Average" if score > 50 else "Needs Improvement"
        return {
            "score": score,
            "verdict": verdict,
            "feedback": "Unable to connect to Gemini API for real-time grading. This is a local fallback score based on answer length.",
            "missing_details": [
                "Detailed technical examples of implementation.",
                "Structure your answer using the STAR method (Situation, Task, Action, Result)."
            ]
        }

def get_parsing_fallback(text):
    """
    Regular expressions fallback parser for when API keys are missing or fail.
    """
    # Simple regex parsing
    email_match = re.search(r'[\w\.-]+@[\w\.-]+\.\w+', text)
    phone_match = re.search(r'(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}', text)
    
    email = email_match.group(0) if email_match else ""
    phone = phone_match.group(0) if phone_match else ""
    
    # Try to extract a name (often the first line or two)
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    name = lines[0] if lines else "Candidate Name"
    if len(name) > 30 or "@" in name or ":" in name:
        name = "Extracted Resume"

    # Match common skills against the text
    common_skills = [
        "Python", "JavaScript", "React", "Node.js", "Java", "Spring Boot", "C++", 
        "SQL", "MongoDB", "PostgreSQL", "Docker", "Kubernetes", "AWS", "Git", 
        "Flutter", "Dart", "HTML", "CSS", "Tailwind CSS", "Express", "TypeScript"
    ]
    extracted_skills = []
    text_lower = text.lower()
    for skill in common_skills:
        # Match as word boundaries
        if re.search(rf'\b{re.escape(skill.lower())}\b', text_lower):
            extracted_skills.append(skill)

    return {
        "name": name,
        "email": email,
        "phone": phone,
        "links": [],
        "skills": extracted_skills if extracted_skills else ["Python", "Git", "SQL"],
        "education": [],
        "experience": [],
        "summary": "Parsed locally. (Enable your Gemini API Key in the backend .env file to enable full AI parsing)."
    }

def get_ats_fallback(skills, job_description):
    """
    Calculate keyword matching overlap locally for zero-cost / fallback.
    """
    jd_words = re.findall(r'\b\w+\b', job_description.lower())
    matching = []
    missing = []
    
    skills_lower = [s.lower() for s in skills]
    for skill in skills:
        if skill.lower() in jd_words or any(s in job_description.lower() for s in [skill.lower()]):
            matching.append(skill)
        else:
            missing.append(skill)
            
    # Estimate score based on overlap
    total_skills = len(skills)
    matched_count = len(matching)
    score = int((matched_count / total_skills) * 100) if total_skills > 0 else 50
    
    return {
        "match_score": max(min(score, 95), 15), # Cap between 15% and 95%
        "matching_skills": matching,
        "missing_keywords": missing[:5],
        "action_plans": [
            "Integrate missing skill words in your experience descriptions.",
            "Tailor your project headers to use vocabulary from the job description.",
            "Provide quantitative metrics (e.g. 'improved performance by 20%') for listed skills."
        ]
    }
