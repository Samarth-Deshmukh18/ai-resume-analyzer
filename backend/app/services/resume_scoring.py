import re
import unicodedata


SCORING_VERSION = "1.4"


# ----------------------------------------
# Resume section aliases
# ----------------------------------------

SECTION_ALIASES = {
    "skills": {
        "skills", "technical skills", "core competencies",
        "professional skills", "key skills", "technical expertise",
        "skills and tools", "technical proficiencies",
        "skill set", "skills and competencies",
    },

    "experience": {
        "experience", "work experience",
        "professional experience", "internship",
        "internships", "internship experience",
        "internship experiences", "employment history",
        "work history", "industrial training",
        "relevant experience", "career history",
        "work and internship experience",
        "professional experience and internships",
        "internships and work experience",
        "work experience and internships",
    },

    "education": {
        "education", "academic qualifications",
        "academic background", "educational qualifications",
        "academic profile", "qualifications",
        "education and qualifications",
    },

    "projects": {
        "projects", "academic projects", "personal projects",
        "technical projects", "key projects",
        "project experience", "selected projects",
        "major projects", "research projects",
        "projects and research",
    },

    "certifications": {
        "certifications", "certificates", "licenses",
        "courses", "certifications and training",
        "licenses and certifications",
        "training and certifications",
        "professional certifications",
    },

    "summary": {
        "summary", "professional summary", "profile",
        "career objective", "objective", "about me",
        "profile summary", "personal statement",
    },

    "achievements": {
        "achievements", "awards", "honors", "honours",
        "awards and achievements", "honors and awards",
        "honours and awards", "accomplishments",
        "awards and honors", "awards and honours",
    },

    "contact": {
        "contact", "contact information", "contact details",
    },

    "other": {
        "interests", "hobbies", "languages",
        "spoken languages", "language proficiency",
        "references", "declaration", "volunteering",
        "volunteer experience", "publications",
        "extracurricular activities",
        "additional information", "personal details",
        "activities", "leadership",
    },
}


# ----------------------------------------
# Skill category labels
# ----------------------------------------

SKILL_LABELS = {
    "languages", "programming languages", "coding languages",
    "frameworks", "tools", "frameworks and tools",
    "developer tools", "databases", "libraries",
    "soft skills", "technical skills", "platforms",
    "operating systems", "cloud", "cloud platforms",
    "web technologies", "technologies", "programming",
    "data analysis", "skills", "software", "data science",
    "machine learning", "version control",
    "programming and scripting", "tools and technologies",
    "database technologies",
}


# ----------------------------------------
# Normalize section headings
# ----------------------------------------

def normalize_heading(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).casefold()

    value = value.strip(" \t:–—-•▪●")

    return re.sub(
        r"\s+",
        " ",
        value.replace("&", " and "),
    ).strip()


# ----------------------------------------
# Build section lookup table
# ----------------------------------------

HEADING_MAP = {
    normalize_heading(alias): section
    for section, aliases in SECTION_ALIASES.items()
    for alias in aliases
}


# ----------------------------------------
# Flexible project heading detection
# ----------------------------------------

PROJECT_HEADING = re.compile(
    r"(?:(?:featured|engineering|software|development|academic|personal|"
    r"professional|technical|selected|relevant|major|key|research|"
    r"notable|independent)\s+){1,4}projects?"
)


def detect_section(value: str) -> str | None:
    heading = normalize_heading(value)

    # Prioritize explicitly recognized headings.
    if heading in HEADING_MAP:
        return HEADING_MAP[heading]

    # Recognize descriptive project headings.
    if PROJECT_HEADING.fullmatch(heading):
        return "projects"

    return None


# ----------------------------------------
# Extract structured resume sections
# ----------------------------------------

def extract_sections(resume_text: str) -> dict[str, str]:
    sections: dict[str, list[str]] = {"header": []}

    current = "header"

    for raw_line in resume_text.splitlines():
        line = raw_line.strip()

        if not line:
            continue

        heading, separator, inline = line.partition(":")
        label = normalize_heading(heading)

        # Preserve skill categories inside the skills section.
        if (
            current == "skills"
            and separator
            and label in SKILL_LABELS
        ):
            sections[current].append(line)
            continue

        # Detect standalone headings.
        detected = detect_section(line)

        # Detect headings containing inline content.
        if detected is None and separator:
            detected = detect_section(heading)

        if detected is not None:
            current = detected

            sections.setdefault(current, [])

            if separator and inline.strip():
                sections[current].append(inline.strip())

        else:
            sections[current].append(line)

    return {
        key: "\n".join(lines)
        for key, lines in sections.items()
    }


# ----------------------------------------
# Placeholder and empty content detection
# ----------------------------------------

PLACEHOLDERS = {
    "none", "n/a", "na", "not applicable",
    "nil", "no experience", "no work experience",
    "no projects", "no skills", "no internships",
    "not available", "tbd", "fresher", "etc", "various",
}


def has_content(value: str) -> bool:
    return any(
        re.search(r"\w", line)
        and line.strip(" \t-•–—▪●.").casefold()
        not in PLACEHOLDERS
        for line in value.splitlines()
    )


# ----------------------------------------
# Standard scoring helper
# ----------------------------------------

def make_score(checks: dict[str, bool]) -> dict:
    return {
        "score": sum(checks.values()) * 5,
        "max_score": len(checks) * 5,
        "checks": checks,
    }


# ========================================
# STRUCTURE SCORING - 20 POINTS
# ========================================

def score_structure(sections: dict[str, str]) -> dict:
    return make_score({
        "Skills section": has_content(
            sections.get("skills", "")
        ),

        "Education or qualifications": any(
            has_content(sections.get(k, ""))
            for k in ("education", "certifications")
        ),

        "Experience or projects": any(
            has_content(sections.get(k, ""))
            for k in ("experience", "projects")
        ),

        "Organized sections": sum(
            has_content(v)
            for k, v in sections.items()
            if k not in {"header", "other", "contact"}
        ) >= 3,
    })


# ========================================
# SKILLS SCORING - 20 POINTS
# ========================================

SKILL_ALIASES = {
    "js": "javascript",
    "ts": "typescript",
    "py": "python",
    "nodejs": "node.js",
    "node js": "node.js",
    "reactjs": "react",
    "react.js": "react",
    "postgres": "postgresql",
    "ms excel": "microsoft excel",
    "excel": "microsoft excel",
    "scikit learn": "scikit-learn",
    "sklearn": "scikit-learn",
    "cpp": "c++",
    "c sharp": "c#",
    "csharp": "c#",
    "powerbi": "power bi",
    "rest api": "rest apis",
    "dotnet": ".net",
}


# ----------------------------------------
# Normalize individual skills
# ----------------------------------------

def normalize_skill(value: str) -> str:
    value = unicodedata.normalize(
        "NFKC", value
    ).casefold().strip()

    value = re.sub(
        r"\s*\((?:basic|basics|beginner|intermediate|"
        r"advanced|proficient|expert|familiar)\)\s*$",
        "",
        value,
    )

    value = re.sub(
        r"\s+", " ", value
    ).strip(" \t-•–—▪●").rstrip(".")

    return SKILL_ALIASES.get(value, value)


# ----------------------------------------
# Extract distinct skills
# ----------------------------------------

def extract_skills(skills_text: str) -> list[str]:
    skills = set()

    category_labels = SKILL_LABELS | {
        "web and api development",
        "web development",
        "frontend development",
        "backend development",
        "databases and storage",
        "development tools",
        "security and core concepts",
        "security",
        "core concepts",
        "cloud and devops",
        "testing and debugging",
        "programming and development",
        "data science and analytics",
        "artificial intelligence and machine learning",
    }

    category_pattern = "|".join(
        re.escape(label).replace(r"\ and\ ", r"\s*(?:&|and)\s*")
        for label in sorted(
            category_labels,
            key=len,
            reverse=True,
        )
    )

    for line in skills_text.splitlines():
        line = unicodedata.normalize("NFKC", line)
        line = line.strip(" \t-•–—▪●")

        # Remove recognized category labels followed by a colon.
        label, separator, remainder = line.partition(":")

        if separator and normalize_heading(label) in category_labels:
            line = remainder

        else:
            # Handle table-style category labels without colons.
            line = re.sub(
                r"^(?:" + category_pattern + r")"
                r"(?:\s*[:|–—]\s*|\s+)(?=\w)",
                "",
                line,
                count=1,
                flags=re.I,
            )

        line = re.sub(
            r"\bHTML\s*/\s*CSS\b",
            "HTML, CSS",
            line,
            flags=re.I,
        )

        for item in re.split(r"[,;|•▪●]", line):
            skill = normalize_skill(item)

            if (
                skill
                and skill not in PLACEHOLDERS
                and skill not in (
                    category_labels - {
                        "data analysis",
                        "machine learning",
                        "data science",
                        "version control",
                    }
                )
                and re.search(r"[a-z]", skill)
            ):
                skills.add(skill)

    return sorted(skills)


# ----------------------------------------
# Check whether a skill has supporting evidence
# ----------------------------------------

def skill_is_mentioned(skill: str, text: str) -> bool:
    variants = {skill} | {
        alias
        for alias, canonical in SKILL_ALIASES.items()
        if canonical == skill
    }

    text = re.sub(
        r"\s+",
        " ",
        unicodedata.normalize("NFKC", text).casefold(),
    )

    return any(
        re.search(
            r"(?<![\w+#])"
            + re.escape(variant)
            + r"(?![\w+#])",
            text,
        )
        for variant in sorted(variants)
    )


# ----------------------------------------
# Calculate skills score
# ----------------------------------------

def score_skills(sections: dict[str, str]) -> dict:
    skills = extract_skills(
        sections.get("skills", "")
    )

    evidence = " ".join(
        sections.get(k, "")
        for k in ("projects", "experience")
    )

    supported = [
        skill
        for skill in skills
        if skill_is_mentioned(skill, evidence)
    ]

    return {
        **make_score({
            "At least 3 distinct skills": len(skills) >= 3,
            "At least 5 distinct skills": len(skills) >= 5,
            "At least 1 supported skill": len(supported) >= 1,
            "At least 2 supported skills": len(supported) >= 2,
        }),

        "skills_detected": skills,
        "supported_skills": supported,
    }


# ========================================
# PROJECTS AND EXPERIENCE SCORING - 25 POINTS
# ========================================

ACTION_VERBS = set(
    "developed built created designed implemented managed led "
    "optimized optimised improved automated analyzed analysed "
    "deployed tested integrated trained researched organized "
    "organised collaborated delivered achieved reduced increased "
    "conducted maintained supported coordinated evaluated resolved "
    "develop build design manage analyze implement lead assisted "
    "worked handled documented added wrote fixed configured launched "
    "monitored reviewed performed solved participated contributed "
    "completed produced presented prepared operated supervised "
    "planned facilitated".split()
)


ACTION_PATTERN = re.compile(
    r"\b(?:" + "|".join(sorted(ACTION_VERBS)) + r")\b"
)


# ----------------------------------------
# Normalize and deduplicate content lines
# ----------------------------------------

def content_lines(content: str) -> list[str]:
    return list(dict.fromkeys(
        re.sub(
            r"\s+",
            " ",
            line.strip(" \t-•–—▪●"),
        ).casefold()
        for line in content.splitlines()
        if has_content(line)
    ))


# ----------------------------------------
# Evaluate projects and experience
# ----------------------------------------

def score_experience_projects(sections: dict[str, str]) -> dict:
    lines = content_lines(
        "\n".join(
            sections.get(k, "")
            for k in ("experience", "projects")
        )
    )

    action_lines = [
        line
        for line in lines
        if ACTION_PATTERN.search(line)
    ]

    return make_score({
        "Projects or experience present": bool(lines),

        "Action verbs used": bool(action_lines),

        "Detailed work description": any(
            len(set(re.findall(r"\b\w+\b", line))) >= 8
            for line in action_lines
        ),

        "Methods or tools mentioned": any(
            re.search(
                r"\b(?:using|with|via|through|by)\s+\w+",
                line,
            )
            for line in action_lines
        ),

        "Purpose or objective mentioned": any(
            re.search(
                r"\b(?:to|for|in order to|so that)\s+\w+",
                line,
            )
            for line in action_lines
        ),
    })


# ========================================
# EDUCATION SCORING - 15 POINTS
# ========================================

QUALIFICATION_PATTERN = re.compile(
    r"\b(?:bachelor(?:'s)?|master(?:'s)?|doctorate|ph\.?d|"
    r"[bm]\.?\s?(?:tech|sc|eng|com|ed|e|a|s)|"
    r"bca|mca|bba|mba|associate|diploma|degree|"
    r"certificate|certification|certified|hsc|ssc|high school)\b"
)


INSTITUTION_PATTERN = re.compile(
    r"\b(?:university|college|institute|school|academy|"
    r"polytechnic|issued by|awarded by|coursera|udemy)\b"
)


def score_education(sections: dict[str, str]) -> dict:
    content = "\n".join(
        sections.get(k, "")
        for k in ("education", "certifications")
    ).casefold()

    return make_score({
        "Education or certifications present": has_content(content),

        "Recognizable qualification": bool(
            QUALIFICATION_PATTERN.search(content)
        ),

        "Institution, issuer or year mentioned": bool(
            INSTITUTION_PATTERN.search(content)
            or re.search(r"\b(?:19\d{2}|20\d{2})\b", content)
        ),
    })


# ========================================
# ACHIEVEMENTS SCORING - 15 POINTS
# ========================================

OUTCOME_PATTERN = re.compile(
    r"\b(?:improved|increased|reduced|saved|optimized|"
    r"optimised|accelerated|exceeded|enhanced|eliminated|"
    r"boosted|decreased)\b"
)


ACHIEVEMENT_PATTERN = re.compile(
    r"\b(?:achieved|won|winner|awarded|ranked|selected|"
    r"solved|completed|delivered)\b"
)


METRIC_PATTERN = re.compile(
    r"\b\d+(?:[.,]\d+)*\+?\s*(?:%|"
    r"(?:users?|customers?|clients?|projects?|records?|"
    r"hours?|minutes?|seconds?|transactions?|downloads?|"
    r"participants?|employees?|students?|datasets?|"
    r"requests?|tasks?|rupees?|dollars?|times|"
    r"coding challenges?|problems?|tests?|tickets?|"
    r"reports?|files?|pages?|points?)\b)"
)


def score_achievements(sections: dict[str, str]) -> dict:
    lines = content_lines(
        "\n".join(
            sections.get(k, "")
            for k in ("experience", "projects", "achievements")
        )
    )

    return make_score({
        "Achievement or impact described": any(
            OUTCOME_PATTERN.search(line)
            or ACHIEVEMENT_PATTERN.search(line)
            for line in lines
        ),

        "Quantifiable details present": any(
            METRIC_PATTERN.search(line)
            for line in lines
        ),

        "Measurable outcome described": any(
            OUTCOME_PATTERN.search(line)
            and METRIC_PATTERN.search(line)
            for line in lines
        ),
    })


# ========================================
# CONTACT SCORING - 5 POINTS
# ========================================

def score_contact(sections: dict[str, str]) -> dict:
    content = "\n".join(
        sections.get(k, "")
        for k in ("header", "contact")
    )

    email_found = bool(
        re.search(
            r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b",
            content,
        )
    )

    phone_pattern = (
        r"(?<![\w.])\+?\d[\d ().-]{8,}\d(?![\w.])"
    )

    phone_found = any(
        10 <= len(re.sub(r"\D", "", match)) <= 15
        for match in re.findall(phone_pattern, content)
    )

    profile_found = bool(
        re.search(
            r"(?:linkedin\.com/in/|github\.com/)[A-Za-z0-9_.-]+",
            content,
            re.I,
        )
    )

    return {
        "score": (
            3 * int(email_found)
            + 2 * int(phone_found or profile_found)
        ),

        "max_score": 5,

        "checks": {
            "Email address present": email_found,
            "Phone number present": phone_found,
            "Professional profile present": profile_found,
        },
    }


# ========================================
# FINAL RESUME SCORE - 100 POINTS
# ========================================

def calculate_resume_score(resume_text: str) -> dict:
    sections = extract_sections(resume_text)

    breakdown = {
        "structure": score_structure(sections),
        "skills": score_skills(sections),
        "experience_projects": score_experience_projects(sections),
        "education": score_education(sections),
        "achievements": score_achievements(sections),
        "contact": score_contact(sections),
    }

    return {
        "scoring_version": SCORING_VERSION,

        "overall_score": sum(
            item["score"]
            for item in breakdown.values()
        ),

        "max_score": 100,

        "breakdown": breakdown,

        "skills_detected": breakdown["skills"]["skills_detected"],

        "supported_skills": breakdown["skills"]["supported_skills"],
    }