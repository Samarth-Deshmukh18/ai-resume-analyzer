<div align="center">

# AI Resume Analyzer

**Analyze smarter. Identify skill gaps. Build a stronger resume.**

A full-stack, AI-powered resume analysis and job matching platform.

[Live Demo](https://ai-resume-analyzer-blue-nine.vercel.app) · [Developer](https://www.linkedin.com/in/samarth-deshmukh-120259330/)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?style=flat-square&logo=google&logoColor=white)

<br>

<img src="docs/screenshots/landing.png" alt="AI Resume Analyzer Landing Page" width="100%">

</div>

---

## Overview

AI Resume Analyzer is an end-to-end web application designed to help students, graduates and job seekers evaluate their resumes, identify improvement opportunities and assess their alignment with specific job descriptions.

The platform combines deterministic scoring algorithms with generative AI to deliver structured evaluations, personalized feedback and actionable career insights.

Built as an independent engineering project, it integrates modern frontend development, REST APIs, database management, document processing, artificial intelligence, authentication and cloud deployment into a unified application.

## Live Application

**Visit:** [ai-resume-analyzer-blue-nine.vercel.app](https://ai-resume-analyzer-blue-nine.vercel.app)

> The application runs on free-tier cloud infrastructure. The backend may require 50 seconds or longer to respond after a period of inactivity. Please use sample resumes without sensitive personal information when exploring the application.

## Key Features

| Feature | Description |
|---|---|
| Resume Analysis | Upload PDF and DOCX resumes for structured evaluation. |
| Hybrid Scoring | Generate consistent resume scores using rule-based evaluation criteria. |
| AI-Powered Feedback | Receive contextual strengths, weaknesses and improvement suggestions. |
| Job Description Matching | Compare resume content against specific job requirements. |
| Skill Gap Detection | Identify matching, missing and additional skills. |
| Personalized Dashboard | Access resume scores, analysis results and account information. |
| Analysis History | Retrieve previous resume analyses and job matching results. |
| Resume Management | Upload, organize and delete resumes. |
| Authentication | Register, log in and access protected user resources. |
| Account Management | Update profile details, change passwords and delete accounts. |
| Responsive Interface | Access the platform across desktop and mobile devices. |

## Application Showcase

### Personalized Dashboard

A centralized workspace for resume uploads, scoring and analysis.

<img src="docs/screenshots/dashboard.png" alt="Personalized Dashboard" width="100%">

### Resume Analysis

Structured resume evaluation with an overall score and category-level breakdown.

<img src="docs/screenshots/resume-analysis.png" alt="Resume Analysis Results" width="100%">

### AI-Powered Feedback

Contextual recommendations covering resume strengths, weaknesses and improvement opportunities.

<img src="docs/screenshots/ai-feedback.png" alt="AI Generated Resume Feedback" width="100%">

### Job Description Matching

Resume-to-job comparison with match scoring, skill-gap identification, experience alignment and AI recommendations.

<details>
<summary>View complete job matching results</summary>

<br>

<img src="docs/screenshots/job-match.jpeg" alt="Job Description Matching Results" width="100%">

</details>

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | Python, FastAPI, Uvicorn |
| Database | PostgreSQL, Supabase |
| ORM | SQLAlchemy |
| Database Migrations | Alembic |
| Artificial Intelligence | Google Gemini API |
| Authentication | JWT, bcrypt |
| Document Processing | pdfplumber, PyMuPDF, python-docx |
| File Storage | Supabase Storage |
| API Rate Limiting | SlowAPI |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    U["User / Web Browser"] --> F["Next.js Frontend - Vercel"]
    F -->|"HTTPS REST API / JWT"| B["FastAPI Backend - Render"]

    B --> A["Authentication and Authorization"]
    B --> V["Document Validation"]
    B --> H["History and Account Management"]

    V --> P["PDF / DOCX Text Extraction"]
    V --> S["Private Supabase Storage"]

    P --> R["Rule-Based Resume Scoring"]
    P --> J["Job Matching Engine"]
    P --> G["Google Gemini API"]

    R --> O["Structured Analysis Results"]
    J --> O
    G --> O

    A --> D["Supabase PostgreSQL"]
    H --> D
    O --> D
    O --> B
```

The application follows a decoupled architecture, separating the presentation layer, business logic, persistent data storage and external AI integration.

## AI and Analysis Methodology

### Hybrid Resume Evaluation

Rather than relying entirely on a generative AI model for scoring, the application separates quantitative evaluation from qualitative feedback.

**Deterministic evaluation**

- Resume structure and completeness
- Technical skills
- Experience and projects
- Education
- Achievements
- Contact information

**Generative AI feedback**

- Contextual resume strengths
- Areas requiring improvement
- Actionable recommendations
- Job-specific guidance

This approach supports consistent scoring while leveraging generative AI for contextual interpretation and personalized feedback.

### Job Matching Pipeline

1. Extract text from the selected resume.
2. Process the supplied job description.
3. Identify relevant skills and requirements.
4. Compare resume content against job requirements.
5. Calculate a match score.
6. Identify matching and missing skills.
7. Generate contextual AI recommendations.
8. Store results for future retrieval.

## Engineering Highlights

- **Separation of concerns:** Independent frontend and backend services with REST-based communication.
- **Hybrid AI architecture:** Deterministic scoring combined with generative AI feedback.
- **Asynchronous backend:** FastAPI and asynchronous database operations.
- **Persistent data management:** Relational database models and version-controlled schema migrations.
- **Duplicate detection:** Resume fingerprinting to identify duplicate uploads.
- **Analysis caching:** Reuse existing results where applicable to reduce unnecessary AI requests.
- **Private document storage:** User resumes stored in a private cloud storage bucket.
- **Modular codebase:** Dedicated API, service, model, schema and configuration layers.
- **Cloud deployment:** Independently hosted frontend, backend, database and file storage.

## Security and Privacy

The application implements baseline security controls across authentication, API access and document handling.

| Security Control | Implementation |
|---|---|
| Authentication | JWT-based access tokens |
| Password Protection | bcrypt password hashing |
| Authorization | Protected endpoints and user-specific resource access |
| Rate Limiting | API request limits using SlowAPI |
| Upload Validation | File size, format and content validation |
| Private Storage | Restricted resume storage bucket |
| CORS | Restricted production frontend origin |
| Secret Management | Environment-based configuration |
| Transport Security | HTTPS communication |
| Security Headers | Browser security response headers |
| API Documentation | Public Swagger and OpenAPI documentation disabled in production |

Production verification included unauthenticated endpoint rejection, CORS behavior, security response headers and preliminary Git secret scanning.

These controls provide baseline protection but do not constitute a comprehensive or independent security audit.

Resume text is processed by an external AI provider. Users should avoid uploading confidential or sensitive personal information.

## Project Structure

```text
AI-Resume-Analyzer/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   ├── alembic/
│   ├── alembic.ini
│   └── requirements.txt
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   └── app/
│   ├── package.json
│   └── next.config.ts
│
├── docs/
│   └── screenshots/
│       ├── landing.png
│       ├── dashboard.png
│       ├── resume-analysis.png
│       ├── ai-feedback.png
│       └── job-match.jpeg
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.13
- Node.js and npm
- Git
- Supabase project
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/Samarth-Deshmukh18/ai-resume-analyzer.git
cd ai-resume-analyzer
```

Repository access is required while the repository remains private.

### 2. Configure the Backend

The following commands are intended for Windows PowerShell.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Create a `.env` file inside the backend directory.

```env
DATABASE_URL=your_postgresql_connection_string
JWT_SECRET_KEY=your_secure_random_secret
GEMINI_API_KEY=your_gemini_api_key
SUPABASE_URL=your_supabase_project_url
SUPABASE_SECRET_KEY=your_supabase_secret_key
FRONTEND_URL=http://localhost:3000
```

Configure the Supabase database and create the private resume storage bucket required by the application.

Apply database migrations:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Start the backend:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Backend: `http://127.0.0.1:8000`

### 3. Configure the Frontend

Open a separate terminal from the project root.

```powershell
cd frontend
npm.cmd ci
```

Create a `.env.local` file inside the frontend directory.

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
```

Start the development server:

```powershell
npm.cmd run dev -- --webpack
```

Frontend: `http://localhost:3000`

> Never commit actual credentials, API keys or environment files to version control.

## Cloud Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | Supabase PostgreSQL |
| Document Storage | Supabase Storage |
| AI Processing | Google Gemini |

The application was developed and deployed using free-tier cloud services, with zero paid infrastructure expenditure at the time of initial deployment.

The deployed application operates independently of the local development environment.

## Testing and Verification

Manual functional testing covered:

- User registration and authentication
- Resume upload and analysis
- Job description matching
- Resume and analysis history
- Profile management
- Password changes
- Account deletion
- Desktop and mobile usability
- Production API authentication and CORS behavior

Automated test coverage and independent security assessment remain areas for future improvement.

## Known Limitations

- Resume uploads are limited to PDF and DOCX files up to 5 MB.
- Free-tier hosting may introduce cold starts and service availability limitations.
- AI processing is subject to provider quotas.
- AI-generated feedback may contain inaccuracies.
- Resume scores are indicative and do not guarantee ATS acceptance or employment outcomes.
- In-memory API rate limiting is not intended for distributed, large-scale deployments.
- The application has not undergone an independent security audit.

## Future Roadmap

- Email verification and password recovery
- Automated unit and integration testing
- Enhanced monitoring and observability
- Downloadable analysis reports
- AI-assisted resume rewriting
- Expanded resume evaluation criteria
- Advanced career recommendations

## Developer

**Samarth Deshmukh**

B.Tech — Artificial Intelligence and Data Science

Interested in artificial intelligence, data science, backend engineering and building practical software solutions.

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/samarth-deshmukh-120259330/)
[![GitHub](https://img.shields.io/badge/GitHub-Profile-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/Samarth-Deshmukh18)

---

<div align="center">

**Designed, developed and deployed by Samarth Deshmukh.**

</div>