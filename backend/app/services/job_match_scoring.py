import re
import unicodedata


SCORING_VERSION = "1.0"


# ----------------------------------------
# Technical skills and recognized aliases
# ----------------------------------------

SKILL_ALIASES = {
    # Programming languages
    "Python": ["python", "python3", "python 3"],
    "Java": ["java"],
    "JavaScript": ["javascript", "js", "ecmascript"],
    "TypeScript": ["typescript", "ts"],
    "C": ["c programming", "c language"],
    "C++": ["c++", "cpp"],
    "C#": ["c#", "c sharp"],
    "Go": ["golang", "go programming"],
    "Rust": ["rust"],
    "Kotlin": ["kotlin"],
    "Swift": ["swift"],
    "PHP": ["php"],
    "Ruby": ["ruby"],
    "R": ["r programming", "r language", "rstudio"],
    "Scala": ["scala"],
    "Dart": ["dart"],

    # Frontend development
    "HTML": ["html", "html5"],
    "CSS": ["css", "css3"],
    "React": ["react", "react.js", "reactjs"],
    "Next.js": ["next.js", "nextjs"],
    "Angular": ["angular", "angularjs"],
    "Vue.js": ["vue", "vue.js", "vuejs"],
    "Tailwind CSS": ["tailwind css", "tailwindcss", "tailwind"],
    "Bootstrap": ["bootstrap"],
    "Redux": ["redux"],
    "Sass": ["sass", "scss"],
    "jQuery": ["jquery"],

    # Backend development
    "FastAPI": ["fastapi", "fast api"],
    "Django": ["django"],
    "Flask": ["flask"],
    "Node.js": ["node.js", "nodejs"],
    "Express.js": ["express.js", "expressjs"],
    "Spring Boot": ["spring boot", "springboot"],
    "REST APIs": [
        "rest api",
        "rest apis",
        "restful api",
        "restful apis",
        "restful services",
        "restful web services",
    ],
    "GraphQL": ["graphql"],
    "Microservices": ["microservices", "microservice"],
    "WebSockets": ["websocket", "websockets"],
    "SQLAlchemy": ["sqlalchemy"],
    "Alembic": ["alembic"],
    "Pydantic": ["pydantic"],
    "JWT": ["jwt", "json web token", "json web tokens"],
    "OAuth": ["oauth", "oauth2", "oauth 2.0"],

    # Databases
    "SQL": ["sql", "structured query language"],
    "PostgreSQL": ["postgresql", "postgres"],
    "MySQL": ["mysql"],
    "SQLite": ["sqlite", "sqlite3"],
    "MongoDB": ["mongodb", "mongo db"],
    "Redis": ["redis"],
    "Oracle Database": ["oracle database", "oracle db"],
    "SQL Server": [
        "sql server",
        "microsoft sql server",
        "mssql",
    ],
    "Firebase": ["firebase"],
    "Supabase": ["supabase"],
    "NoSQL": ["nosql", "no sql"],
    "DynamoDB": ["dynamodb"],

    # Artificial intelligence and machine learning
    "Artificial Intelligence": [
        "artificial intelligence",
        "ai",
    ],
    "Machine Learning": [
        "machine learning",
        "ml",
    ],
    "Deep Learning": [
        "deep learning",
    ],
    "Generative AI": [
        "generative ai",
        "genai",
        "gen ai",
    ],
    "Natural Language Processing": [
        "natural language processing",
        "nlp",
    ],
    "Computer Vision": [
        "computer vision",
    ],
    "Large Language Models": [
        "large language model",
        "large language models",
        "llm",
        "llms",
    ],
    "Neural Networks": [
        "neural network",
        "neural networks",
        "artificial neural networks",
    ],
    "TensorFlow": ["tensorflow"],
    "PyTorch": ["pytorch"],
    "Keras": ["keras"],
    "Scikit-learn": [
        "scikit-learn",
        "scikit learn",
        "sklearn",
    ],
    "OpenCV": ["opencv"],
    "Hugging Face": ["hugging face", "huggingface"],
    "LangChain": ["langchain"],
    "RAG": [
        "retrieval augmented generation",
        "retrieval-augmented generation",
        "rag",
    ],
    "Prompt Engineering": ["prompt engineering"],
    "Feature Engineering": ["feature engineering"],
    "Model Deployment": ["model deployment"],
    "MLOps": ["mlops", "ml ops"],
    "XGBoost": ["xgboost"],
    "Transformers": ["transformers", "transformer models"],

    # Data science and analytics
    "Data Science": ["data science"],
    "Data Analysis": [
        "data analysis",
        "data analytics",
    ],
    "Data Visualization": [
        "data visualization",
        "data visualisation",
    ],
    "Pandas": ["pandas"],
    "NumPy": ["numpy"],
    "Matplotlib": ["matplotlib"],
    "Seaborn": ["seaborn"],
    "Plotly": ["plotly"],
    "SciPy": ["scipy"],
    "Power BI": ["power bi", "powerbi"],
    "Tableau": ["tableau"],
    "Excel": [
        "excel",
        "microsoft excel",
        "ms excel",
    ],
    "Statistics": [
        "statistics",
        "statistical analysis",
    ],
    "Probability": ["probability"],
    "Data Cleaning": [
        "data cleaning",
        "data cleansing",
    ],
    "Data Preprocessing": [
        "data preprocessing",
        "data pre-processing",
    ],
    "Exploratory Data Analysis": [
        "exploratory data analysis",
        "eda",
    ],
    "Business Intelligence": [
        "business intelligence",
    ],
    "ETL": [
        "etl",
        "extract transform load",
    ],
    "Apache Spark": ["apache spark", "pyspark"],
    "Hadoop": ["hadoop"],
    "Apache Kafka": ["apache kafka", "kafka"],
    "Data Engineering": ["data engineering"],
    "Data Warehousing": [
        "data warehousing",
        "data warehouse",
    ],

    # Cloud and DevOps
    "AWS": ["aws", "amazon web services"],
    "Microsoft Azure": [
        "microsoft azure",
        "azure",
    ],
    "Google Cloud": [
        "google cloud",
        "google cloud platform",
        "gcp",
    ],
    "Docker": ["docker"],
    "Kubernetes": ["kubernetes", "k8s"],
    "CI/CD": [
        "ci/cd",
        "ci cd",
        "continuous integration",
        "continuous deployment",
    ],
    "GitHub Actions": ["github actions"],
    "Jenkins": ["jenkins"],
    "Terraform": ["terraform"],
    "Linux": ["linux"],
    "Bash": ["bash", "bash scripting"],
    "Shell Scripting": ["shell scripting"],
    "Nginx": ["nginx"],
    "Vercel": ["vercel"],

    # Development tools and testing
    "Git": ["git"],
    "GitHub": ["github"],
    "GitLab": ["gitlab"],
    "Postman": ["postman"],
    "VS Code": [
        "vs code",
        "vscode",
        "visual studio code",
    ],
    "Jupyter Notebook": [
        "jupyter",
        "jupyter notebook",
        "jupyter notebooks",
    ],
    "Google Colab": [
        "google colab",
        "colab",
    ],
    "Pytest": ["pytest"],
    "Selenium": ["selenium"],
    "Unit Testing": ["unit testing", "unit tests"],
    "Integration Testing": ["integration testing"],
    "Jira": ["jira"],
    "Figma": ["figma"],

    # Computer science fundamentals
    "Data Structures": [
        "data structures",
        "data structure",
        "dsa",
    ],
    "Algorithms": [
        "algorithms",
        "algorithm design",
        "dsa",
    ],
    "Object-Oriented Programming": [
        "object-oriented programming",
        "object oriented programming",
        "oop",
        "oops",
    ],
    "DBMS": [
        "dbms",
        "database management systems",
    ],
    "Operating Systems": ["operating systems"],
    "Computer Networks": [
        "computer networks",
        "computer networking",
    ],
    "System Design": ["system design"],
    "Software Engineering": ["software engineering"],
    "Software Development": ["software development"],
    "Agile": ["agile"],
    "Scrum": ["scrum"],
    "SDLC": [
        "sdlc",
        "software development life cycle",
    ],

    # Mobile development
    "Android Development": [
        "android development",
        "android studio",
    ],
    "Flutter": ["flutter"],
    "React Native": ["react native"],
    "iOS Development": ["ios development"],

    # Professional skills
    "Communication": [
        "communication skills",
        "written communication",
        "verbal communication",
    ],
    "Problem Solving": [
        "problem solving",
        "problem-solving",
    ],
    "Teamwork": [
        "teamwork",
        "team work",
        "team collaboration",
    ],
    "Leadership": ["leadership"],
    "Critical Thinking": ["critical thinking"],
    "Time Management": ["time management"],
    "Analytical Thinking": [
        "analytical thinking",
        "analytical skills",
    ],
    "Project Management": ["project management"],
}


# ----------------------------------------
# Normalize input text
# ----------------------------------------

def normalize_text(text: str) -> str:
    if not text:
        return ""

    text = unicodedata.normalize("NFKC", text)
    text = text.casefold()

    text = text.replace("–", "-")
    text = text.replace("—", "-")
    text = text.replace("‑", "-")

    text = re.sub(r"\s+", " ", text)

    return text.strip()


# ----------------------------------------
# Compile skill detection patterns
# ----------------------------------------

def build_skill_patterns() -> dict:
    patterns = {}

    for skill, aliases in SKILL_ALIASES.items():
        escaped_aliases = [
            re.escape(normalize_text(alias))
            for alias in aliases
        ]

        escaped_aliases.sort(
            key=len,
            reverse=True,
        )

        pattern = (
            r"(?<![\w+#])(?:"
            + "|".join(escaped_aliases)
            + r")(?![\w+#])"
        )

        patterns[skill] = re.compile(pattern)

    return patterns


SKILL_PATTERNS = build_skill_patterns()


# ----------------------------------------
# Extract recognized skills
# ----------------------------------------

def extract_skills(text: str) -> set[str]:
    normalized_text = normalize_text(text)

    if not normalized_text:
        return set()

    detected_skills = set()

    for skill, pattern in SKILL_PATTERNS.items():
        if pattern.search(normalized_text):
            detected_skills.add(skill)

    return detected_skills


# ----------------------------------------
# Determine match classification
# ----------------------------------------

def get_match_level(score: int) -> str:
    if score >= 90:
        return "Excellent Match"

    if score >= 75:
        return "Strong Match"

    if score >= 60:
        return "Moderate Match"

    if score >= 40:
        return "Partial Match"

    return "Low Match"


# ----------------------------------------
# Calculate deterministic job match
# ----------------------------------------

def calculate_job_match_score(
    resume_text: str,
    job_description: str,
) -> dict:

    if not resume_text or not resume_text.strip():
        raise ValueError(
            "Resume text cannot be empty."
        )

    if not job_description or not job_description.strip():
        raise ValueError(
            "Job description cannot be empty."
        )

    resume_skills = extract_skills(resume_text)

    job_skills = extract_skills(job_description)

    if not job_skills:
        raise ValueError(
            "No recognized skills were found in the job "
            "description. Please provide a more detailed "
            "job description."
        )

    # Skills present in both documents

    matching_skills = resume_skills.intersection(
        job_skills
    )

    # Skills mentioned in the job description
    # but absent from the resume

    missing_skills = job_skills.difference(
        resume_skills
    )

    # Additional skills present in the resume

    additional_skills = resume_skills.difference(
        job_skills
    )

    total_job_skills = len(job_skills)

    total_matching_skills = len(matching_skills)

    total_missing_skills = len(missing_skills)

    # Calculate recognized skill coverage

    match_score = round(
        (total_matching_skills / total_job_skills) * 100
    )

    match_score = max(
        0,
        min(100, match_score),
    )

    return {
        "scoring_version": SCORING_VERSION,
        "match_score": match_score,
        "match_level": get_match_level(match_score),
        "matching_skills": sorted(
            matching_skills,
            key=str.casefold,
        ),
        "missing_skills": sorted(
            missing_skills,
            key=str.casefold,
        ),
        "additional_skills": sorted(
            additional_skills,
            key=str.casefold,
        ),
        "job_skills": sorted(
            job_skills,
            key=str.casefold,
        ),
        "resume_skills": sorted(
            resume_skills,
            key=str.casefold,
        ),
        "breakdown": {
            "total_job_skills": total_job_skills,
            "total_matching_skills": total_matching_skills,
            "total_missing_skills": total_missing_skills,
            "skill_coverage_percentage": match_score,
        },
    }