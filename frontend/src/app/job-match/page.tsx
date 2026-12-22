"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL = "http://127.0.0.1:8000/api/v1";

interface Resume {
  id: number;
  filename: string;
  extracted_text: string | null;
}

interface MatchBreakdown {
  total_job_skills: number;
  total_matching_skills: number;
  total_missing_skills: number;
  skill_coverage_percentage: number;
}

interface JobMatchResult {
  match_score: number;
  match_level: string;
  matching_skills: string[];
  missing_skills: string[];
  additional_skills: string[];
  job_skills: string[];
  resume_skills: string[];
  experience_alignment: string;
  suggestions: string[];
  scoring_version: string;
  breakdown: MatchBreakdown;
}

export default function JobMatchPage() {
  const router = useRouter();
  const requestInProgress = useRef(false);

  const [resumes, setResumes] = useState<Resume[]>([]);

  const [selectedResumeId, setSelectedResumeId] =
    useState("");

  const [jobDescription, setJobDescription] =
    useState("");

  const [result, setResult] =
    useState<JobMatchResult | null>(null);

  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [loadError, setLoadError] = useState("");

  // Retrieve uploaded resumes

  useEffect(() => {
    const controller = new AbortController();

    async function fetchResumes() {
      const token = localStorage.getItem("token");

      if (!token) {
        router.replace("/login");
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/resumes/`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        if (response.status === 401) {
          localStorage.removeItem("token");
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to load resumes.");
        }

        const data: Resume[] = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid resume data.");
        }

        setResumes(data);

      } catch {
        if (!controller.signal.aborted) {
          setLoadError(
            "Unable to load your resumes. Please refresh the page."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchResumes();

    return () => controller.abort();
  }, [router]);

  // Logout

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  // Reset previous results

  const clearResults = () => {
    setResult(null);
    setError("");
    setStatus("");
  };

  // Match resume against job description

  const handleJobMatch = async () => {
    if (requestInProgress.current) return;

    clearResults();

    const token = localStorage.getItem("token");

    if (!token) {
      handleLogout();
      return;
    }

    if (!selectedResumeId) {
      setError("Please select a resume.");
      return;
    }

    const selectedResume = resumes.find(
      (resume) => resume.id === Number(selectedResumeId)
    );

    if (!selectedResume?.extracted_text?.trim()) {
      setError(
        "The selected resume does not contain readable text."
      );
      return;
    }

    const description = jobDescription.trim();

    if (description.length < 50) {
      setError(
        "Job description must contain at least 50 characters."
      );
      return;
    }

    if (description.length > 15000) {
      setError(
        "Job description must not exceed 15,000 characters."
      );
      return;
    }

    requestInProgress.current = true;

    setMatching(true);
    setStatus("Comparing your resume with the job description...");

    try {
      const response = await fetch(
        `${API_URL}/job-match/${selectedResumeId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            job_description: description,
          }),
        }
      );

      if (response.status === 401) {
        handleLogout();
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Unable to complete job matching."
        );
      }

      const matchResult = data?.result;

      if (
        !matchResult ||
        !Number.isFinite(matchResult.match_score) ||
        matchResult.match_score < 0 ||
        matchResult.match_score > 100 ||
        !matchResult.breakdown ||
        !Array.isArray(matchResult.matching_skills) ||
        !Array.isArray(matchResult.missing_skills) ||
        !Array.isArray(matchResult.additional_skills) ||
        !Array.isArray(matchResult.suggestions)
      ) {
        throw new Error(
          "The server returned an invalid job match result."
        );
      }

      setResult(matchResult);

      setStatus(
        data.cached
          ? "Saved job match retrieved successfully."
          : "Job matching completed successfully."
      );

    } catch (err) {
      setStatus("");

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );

    } finally {
      requestInProgress.current = false;
      setMatching(false);
    }
  };

  // Score text colour

  const getScoreColor = (score: number) => {
    if (score >= 75) return "text-green-700";
    if (score >= 60) return "text-amber-700";
    return "text-red-700";
  };

  // Progress bar colour

  const getProgressColor = (score: number) => {
    if (score >= 75) return "bg-green-600";
    if (score >= 60) return "bg-amber-500";
    return "bg-red-500";
  };

  return (
    <main className="min-h-screen bg-zinc-100 px-5 py-8 text-zinc-900">

      <div className="mx-auto max-w-6xl">

        {/* Header */}

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

          <div>
            <h1 className="text-3xl font-bold">
              Job Description Match
            </h1>

            <p className="mt-2 text-sm text-zinc-600">
              Compare your resume with a job description and
              identify opportunities for improvement.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">

            <button
              onClick={() => router.push("/dashboard")}
              disabled={matching}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
            >
              Dashboard
            </button>

            <button
              onClick={() => router.push("/resumes")}
              disabled={matching}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
            >
              My Resumes
            </button>

            <button
              onClick={handleLogout}
              disabled={matching}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              Logout
            </button>

          </div>
        </div>

        {/* Loading state */}

        {loading && (
          <div className="rounded-xl bg-white p-8 text-center shadow-sm">
            Loading your resumes...
          </div>
        )}

        {/* Resume loading error */}

        {loadError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
          >
            {loadError}
          </div>
        )}

        {/* Empty state */}

        {!loading && !loadError && resumes.length === 0 && (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">

            <h2 className="text-xl font-semibold">
              No resumes available
            </h2>

            <p className="mt-2 text-zinc-600">
              Upload a resume before comparing it with a job.
            </p>

            <button
              onClick={() => router.push("/dashboard")}
              className="mt-5 rounded-lg bg-black px-5 py-3 text-white hover:bg-zinc-800"
            >
              Upload Resume
            </button>

          </div>
        )}

        {/* Job matching form */}

        {!loading && !loadError && resumes.length > 0 && (
          <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

            {/* Resume selection */}

            <div>
              <label
                htmlFor="resume"
                className="mb-3 block text-lg font-semibold"
              >
                Select Resume
              </label>

              <select
                id="resume"
                value={selectedResumeId}
                disabled={matching}
                onChange={(event) => {
                  setSelectedResumeId(event.target.value);
                  clearResults();
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-50"
              >
                <option value="">
                  Choose a resume
                </option>

                {resumes.map((resume) => (
                  <option
                    key={resume.id}
                    value={resume.id}
                    disabled={!resume.extracted_text?.trim()}
                  >
                    {resume.filename} — Resume #{resume.id}
                  </option>
                ))}
              </select>
            </div>

            {/* Job description input */}

            <div className="mt-6">

              <label
                htmlFor="jobDescription"
                className="mb-3 block text-lg font-semibold"
              >
                Job Description
              </label>

              <textarea
                id="jobDescription"
                rows={10}
                maxLength={15000}
                value={jobDescription}
                disabled={matching}
                onChange={(event) => {
                  setJobDescription(event.target.value);
                  clearResults();
                }}
                placeholder="Paste the job description, required skills, responsibilities and qualifications here..."
                className="w-full resize-y rounded-lg border border-zinc-300 bg-white p-4 text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-zinc-900 disabled:opacity-50"
              />

              <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-zinc-500">

                <span>
                  Minimum 50 characters
                </span>

                <span>
                  {jobDescription.length.toLocaleString()} / 15,000
                </span>

              </div>

            </div>

            {/* Action buttons */}

            <div className="mt-6 flex flex-wrap gap-3">

              <button
                onClick={handleJobMatch}
                disabled={
                  matching ||
                  !selectedResumeId ||
                  jobDescription.trim().length < 50
                }
                className="rounded-lg bg-zinc-900 px-6 py-3 font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400"
              >
                {matching
                  ? "Analyzing Match..."
                  : "Analyze Job Match"}
              </button>

              <button
                onClick={() => {
                  setSelectedResumeId("");
                  setJobDescription("");
                  clearResults();
                }}
                disabled={matching}
                className="rounded-lg border border-zinc-300 px-6 py-3 font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-50"
              >
                Clear
              </button>

            </div>

            {/* Status notification */}

            {status && (
              <div
                role="status"
                className={`mt-5 rounded-lg p-4 text-sm ${
                  matching
                    ? "bg-blue-50 text-blue-700"
                    : "bg-green-50 text-green-700"
                }`}
              >
                {status}
              </div>
            )}

            {/* Error notification */}

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

          </section>
        )}

        {/* Job matching results */}

        {result && (
          <div className="mt-8 space-y-6">

            {/* Overall match score */}

            <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

              <h2 className="text-xl font-semibold">
                Job Match Score
              </h2>

              <div className="mt-4 flex flex-wrap items-center gap-4">

                <p
                  className={`text-5xl font-bold ${
                    getScoreColor(result.match_score)
                  }`}
                >
                  {result.match_score}%
                </p>

                <span
                  className={`text-lg font-semibold ${
                    getScoreColor(result.match_score)
                  }`}
                >
                  {result.match_level}
                </span>

              </div>

              <div className="mt-5 h-3 overflow-hidden rounded-full bg-zinc-200">

                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    getProgressColor(result.match_score)
                  }`}
                  style={{
                    width: `${result.match_score}%`,
                  }}
                />

              </div>

              <p className="mt-4 text-sm text-zinc-600">
                This score measures recognized skill coverage
                against the job description.
              </p>

            </section>

            {/* Match statistics */}

            <div className="grid gap-5 sm:grid-cols-3">

              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

                <p className="text-sm text-zinc-600">
                  Recognized Job Skills
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {result.breakdown.total_job_skills}
                </p>

              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

                <p className="text-sm text-zinc-600">
                  Matching Skills
                </p>

                <p className="mt-2 text-3xl font-bold text-green-700">
                  {result.breakdown.total_matching_skills}
                </p>

              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

                <p className="text-sm text-zinc-600">
                  Missing Skills
                </p>

                <p className="mt-2 text-3xl font-bold text-red-700">
                  {result.breakdown.total_missing_skills}
                </p>

              </div>

            </div>

            {/* Matching skills */}

            <SkillSection
              title="Matching Skills"
              skills={result.matching_skills}
              emptyMessage="No matching skills detected."
              color="green"
            />

            {/* Missing skills */}

            <SkillSection
              title="Skills Not Found in Your Resume"
              skills={result.missing_skills}
              emptyMessage="All recognized job skills were found in your resume."
              color="red"
            />

            {/* Additional skills */}

            <SkillSection
              title="Additional Skills in Your Resume"
              skills={result.additional_skills}
              emptyMessage="No additional recognized skills detected."
              color="blue"
            />

            {/* Experience alignment */}

            <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

              <h2 className="text-xl font-semibold">
                Experience Alignment
              </h2>

              <p className="mt-4 whitespace-pre-wrap leading-7 text-zinc-700">
                {result.experience_alignment}
              </p>

            </section>

            {/* AI recommendations */}

            <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

              <h2 className="text-xl font-semibold">
                AI Recommendations
              </h2>

              <ol className="mt-4 list-decimal space-y-4 pl-5 text-zinc-700">

                {result.suggestions.map(
                  (suggestion, index) => (
                    <li
                      key={index}
                      className="leading-7"
                    >
                      {suggestion}
                    </li>
                  )
                )}

              </ol>

            </section>

          </div>
        )}

      </div>
    </main>
  );
}


// ----------------------------------------
// Reusable skill display component
// ----------------------------------------

function SkillSection({
  title,
  skills,
  emptyMessage,
  color,
}: {
  title: string;
  skills: string[];
  emptyMessage: string;
  color: "green" | "red" | "blue";
}) {
  const colorStyles = {
    green: "bg-green-100 text-green-800",
    red: "bg-red-100 text-red-800",
    blue: "bg-blue-100 text-blue-800",
  };

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

      <h2 className="text-xl font-semibold">
        {title}
      </h2>

      {skills.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-3">

          {skills.map((skill) => (
            <span
              key={skill}
              className={`rounded-full px-4 py-2 text-sm font-medium ${
                colorStyles[color]
              }`}
            >
              {skill}
            </span>
          ))}

        </div>
      ) : (
        <p className="mt-4 text-sm text-zinc-600">
          {emptyMessage}
        </p>
      )}

    </section>
  );
}