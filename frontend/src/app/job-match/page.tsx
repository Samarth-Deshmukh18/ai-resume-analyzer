"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000/api/v1";

const MIN_DESCRIPTION_LENGTH = 50;
const MAX_DESCRIPTION_LENGTH = 15000;

// ----------------------------------------
// TypeScript interfaces
// ----------------------------------------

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

// ----------------------------------------
// Validation helpers
// ----------------------------------------

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string")
  );
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isValidPercentage(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function isValidCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isValidResume(value: unknown): value is Resume {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "number" &&
    Number.isInteger(value.id) &&
    value.id > 0 &&
    typeof value.filename === "string" &&
    (
      typeof value.extracted_text === "string" ||
      value.extracted_text === null
    )
  );
}

function isValidMatchResult(
  value: unknown
): value is JobMatchResult {
  if (!isRecord(value)) {
    return false;
  }

  const breakdown = value.breakdown;

  if (!isRecord(breakdown)) {
    return false;
  }

  return (
    isValidPercentage(value.match_score) &&
    typeof value.match_level === "string" &&
    isStringArray(value.matching_skills) &&
    isStringArray(value.missing_skills) &&
    isStringArray(value.additional_skills) &&
    isStringArray(value.job_skills) &&
    isStringArray(value.resume_skills) &&
    typeof value.experience_alignment === "string" &&
    isStringArray(value.suggestions) &&
    typeof value.scoring_version === "string" &&
    isValidCount(breakdown.total_job_skills) &&
    isValidCount(breakdown.total_matching_skills) &&
    isValidCount(breakdown.total_missing_skills) &&
    isValidPercentage(
      breakdown.skill_coverage_percentage
    )
  );
}

// ----------------------------------------
// API error handling
// ----------------------------------------

async function getErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const data = await response.json();

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (Array.isArray(data?.detail)) {
      const messages = data.detail
        .map((item: unknown) => {
          if (
            isRecord(item) &&
            typeof item.msg === "string"
          ) {
            return item.msg;
          }

          return "";
        })
        .filter(Boolean);

      if (messages.length > 0) {
        return messages.join(" ");
      }
    }

    return fallback;
  } catch {
    return fallback;
  }
}

// ----------------------------------------
// Score styling
// ----------------------------------------

function getScoreColor(score: number) {
  if (score >= 80) {
    return "text-green-700";
  }

  if (score >= 60) {
    return "text-amber-700";
  }

  return "text-red-700";
}

function getProgressColor(score: number) {
  if (score >= 80) {
    return "bg-green-600";
  }

  if (score >= 60) {
    return "bg-amber-500";
  }

  return "bg-red-500";
}

// ----------------------------------------
// Main job match page
// ----------------------------------------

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

  const [refreshKey, setRefreshKey] = useState(0);

  // ----------------------------------------
  // Retrieve uploaded resumes
  // ----------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    async function fetchResumes() {
      const token = localStorage.getItem("token");

      if (!token) {
        router.replace("/login");
        return;
      }

      setLoading(true);
      setLoadError("");

      try {
        const response = await fetch(
          `${API_URL}/resumes/`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (response.status === 401) {
          localStorage.removeItem("token");
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(
            await getErrorMessage(
              response,
              "Unable to load your resumes."
            )
          );
        }

        const data: unknown = await response.json();

        if (
          !Array.isArray(data) ||
          !data.every(isValidResume)
        ) {
          throw new Error(
            "The server returned invalid resume data."
          );
        }

        if (!controller.signal.aborted) {
          setResumes(data);
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setLoadError(
          err instanceof TypeError
            ? "Unable to connect to the server. Please try again."
            : err instanceof Error
              ? err.message
              : "Unable to load your resumes."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchResumes();

    return () => {
      controller.abort();
    };
  }, [router, refreshKey]);

  // ----------------------------------------
  // Logout
  // ----------------------------------------

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  // ----------------------------------------
  // Reset previous results
  // ----------------------------------------

  const clearResults = () => {
    setResult(null);
    setError("");
    setStatus("");
  };

  // ----------------------------------------
  // Reset complete form
  // ----------------------------------------

  const handleClear = () => {
    if (requestInProgress.current) {
      return;
    }

    setSelectedResumeId("");
    setJobDescription("");
    clearResults();
  };

  // ----------------------------------------
  // Match resume against job description
  // ----------------------------------------

  const handleJobMatch = async () => {
    if (requestInProgress.current) {
      return;
    }

    clearResults();

    const token = localStorage.getItem("token");

    if (!token) {
      handleLogout();
      return;
    }

    // Validate resume selection

    if (!selectedResumeId) {
      setError("Please select a resume.");
      return;
    }

    const selectedResume = resumes.find(
      (resume) =>
        resume.id === Number(selectedResumeId)
    );

    if (!selectedResume) {
      setError(
        "The selected resume is unavailable."
      );
      return;
    }

    if (!selectedResume.extracted_text?.trim()) {
      setError(
        "The selected resume does not contain readable text."
      );
      return;
    }

    // Validate job description

    const description = jobDescription.trim();

    if (description.length < MIN_DESCRIPTION_LENGTH) {
      setError(
        "Job description must contain at least 50 characters."
      );
      return;
    }

    if (description.length > MAX_DESCRIPTION_LENGTH) {
      setError(
        "Job description must not exceed 15,000 characters."
      );
      return;
    }

    // Prevent simultaneous requests

    requestInProgress.current = true;

    setMatching(true);

    setStatus(
      "Comparing your resume with the job description..."
    );

    try {
      const response = await fetch(
        `${API_URL}/job-match/${selectedResume.id}`,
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

      // Handle expired authentication

      if (response.status === 401) {
        handleLogout();
        return;
      }

      // Handle API errors

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            "Unable to complete job matching. Please try again."
          )
        );
      }

      const data: unknown = await response.json();

      // Validate the server response

      if (
        !isRecord(data) ||
        !isValidMatchResult(data.result)
      ) {
        throw new Error(
          "The server returned an invalid job match result."
        );
      }

      setResult(data.result);

      setStatus(
        data.cached === true
          ? "Saved job match retrieved successfully."
          : "Job matching completed successfully."
      );
    } catch (err) {
      setStatus("");

      setError(
        err instanceof TypeError
          ? "Unable to connect to the server. Please try again."
          : err instanceof Error
            ? err.message
            : "Something went wrong. Please try again."
      );
    } finally {
      requestInProgress.current = false;
      setMatching(false);
    }
  };

  // ----------------------------------------
  // Page layout
  // ----------------------------------------

  return (
    <main className="min-h-screen bg-zinc-100 px-5 py-8 text-zinc-900">
      <div className="mx-auto max-w-6xl">

        {/* Header */}

        <header className="mb-8 flex flex-wrap items-center justify-between gap-5">

          <div>
            <h1 className="text-3xl font-bold">
              Job Description Match
            </h1>

            <p className="mt-2 text-sm text-zinc-600">
              Compare your resume with a job description
              and identify opportunities for improvement.
            </p>
          </div>

          {/* Navigation buttons */}

          <nav
            aria-label="Job match navigation"
            className="flex flex-wrap gap-3"
          >

            {/* Dashboard */}

            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              disabled={matching}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Dashboard
            </button>

            {/* My Resumes */}

            <button
              type="button"
              onClick={() => router.push("/resumes")}
              disabled={matching}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              My Resumes
            </button>

            {/* Job Match History */}

            <button
              type="button"
              onClick={() =>
                router.push("/job-match-history")
              }
              disabled={matching}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Job Match History
            </button>

            {/* Logout */}

            <button
              type="button"
              onClick={handleLogout}
              disabled={matching}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Logout
            </button>

          </nav>

        </header>

        {/* Loading state */}

        {loading && (
          <div
            role="status"
            className="rounded-xl bg-white p-8 text-center shadow-sm"
          >
            Loading your resumes...
          </div>
        )}

        {/* Resume loading error */}

        {!loading && loadError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
          >
            <p>{loadError}</p>

            <button
              type="button"
              onClick={() =>
                setRefreshKey((previous) => previous + 1)
              }
              className="mt-4 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium hover:bg-red-100"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Empty state */}

        {!loading &&
          !loadError &&
          resumes.length === 0 && (
            <div className="rounded-xl bg-white p-10 text-center shadow-sm">

              <h2 className="text-xl font-semibold">
                No resumes available
              </h2>

              <p className="mt-2 text-zinc-600">
                Upload a resume before comparing it with
                a job description.
              </p>

              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="mt-5 rounded-lg bg-black px-5 py-3 text-white hover:bg-zinc-800"
              >
                Upload Resume
              </button>

            </div>
          )}

        {/* Job matching form */}

        {!loading &&
          !loadError &&
          resumes.length > 0 && (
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
                    setSelectedResumeId(
                      event.target.value
                    );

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
                      disabled={
                        !resume.extracted_text?.trim()
                      }
                    >
                      {resume.filename} — Resume #{resume.id}
                      {!resume.extracted_text?.trim()
                        ? " (Text unavailable)"
                        : ""}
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
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  value={jobDescription}
                  disabled={matching}
                  aria-describedby="descriptionHelp"
                  onChange={(event) => {
                    setJobDescription(
                      event.target.value
                    );

                    clearResults();
                  }}
                  placeholder="Paste the job description, required skills, responsibilities and qualifications here..."
                  className="w-full resize-y rounded-lg border border-zinc-300 bg-white p-4 text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-zinc-900 disabled:opacity-50"
                />

                {/* Character counter */}

                <div
                  id="descriptionHelp"
                  className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-zinc-500"
                >
                  <span>
                    Minimum 50 characters
                  </span>

                  <span
                    className={
                      jobDescription.length >=
                      MAX_DESCRIPTION_LENGTH
                        ? "font-medium text-amber-700"
                        : ""
                    }
                  >
                    {jobDescription.length.toLocaleString(
                      "en-US"
                    )}{" "}
                    / 15,000
                  </span>
                </div>

                {/* Minimum length feedback */}

                {jobDescription.length > 0 &&
                  jobDescription.trim().length <
                    MIN_DESCRIPTION_LENGTH && (
                    <p className="mt-2 text-sm text-amber-700">
                      Enter at least{" "}
                      {MIN_DESCRIPTION_LENGTH -
                        jobDescription.trim().length}{" "}
                      more characters.
                    </p>
                  )}
              </div>

              {/* Action buttons */}

              <div className="mt-6 flex flex-wrap gap-3">

                {/* Analyze job match */}

                <button
                  type="button"
                  onClick={handleJobMatch}
                  disabled={
                    matching ||
                    !selectedResumeId ||
                    jobDescription.trim().length <
                      MIN_DESCRIPTION_LENGTH ||
                    jobDescription.trim().length >
                      MAX_DESCRIPTION_LENGTH
                  }
                  className="rounded-lg bg-zinc-900 px-6 py-3 font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400"
                >
                  {matching
                    ? "Analyzing Match..."
                    : "Analyze Job Match"}
                </button>

                {/* Clear form */}

                <button
                  type="button"
                  onClick={handleClear}
                  disabled={matching}
                  className="rounded-lg border border-zinc-300 px-6 py-3 font-medium text-zinc-900 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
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

              {/* Progress bar */}

              <div
                role="progressbar"
                aria-label="Job match score"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={result.match_score}
                className="mt-5 h-3 overflow-hidden rounded-full bg-zinc-200"
              >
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
                This score measures recognized skill
                coverage against the job description.
              </p>

              <p className="mt-2 text-xs text-zinc-500">
                Scoring version {result.scoring_version}
              </p>

            </section>

            {/* Match statistics */}

            <div className="grid gap-5 sm:grid-cols-3">

              {/* Recognized job skills */}

              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

                <p className="text-sm text-zinc-600">
                  Recognized Job Skills
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {result.breakdown.total_job_skills}
                </p>

              </div>

              {/* Matching skills count */}

              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

                <p className="text-sm text-zinc-600">
                  Matching Skills
                </p>

                <p className="mt-2 text-3xl font-bold text-green-700">
                  {result.breakdown.total_matching_skills}
                </p>

              </div>

              {/* Missing skills count */}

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
              emptyMessage={
                result.breakdown.total_job_skills > 0
                  ? "All recognized job skills were found in your resume."
                  : "No job skills were recognized."
              }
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

              <p className="mt-4 whitespace-pre-wrap break-words leading-7 text-zinc-700">
                {result.experience_alignment ||
                  "Experience alignment is unavailable."}
              </p>

            </section>

            {/* AI recommendations */}

            <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

              <h2 className="text-xl font-semibold">
                AI Recommendations
              </h2>

              {result.suggestions.length > 0 ? (
                <ol className="mt-4 list-decimal space-y-4 pl-5 text-zinc-700">
                  {result.suggestions.map(
                    (suggestion, index) => (
                      <li
                        key={index}
                        className="break-words leading-7"
                      >
                        {suggestion}
                      </li>
                    )
                  )}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-zinc-600">
                  No recommendations available.
                </p>
              )}

            </section>

            {/* Result navigation */}

            <div className="flex flex-wrap justify-end gap-3">

              <button
                type="button"
                onClick={handleClear}
                className="rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-medium hover:bg-zinc-50"
              >
                Start New Match
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push("/job-match-history")
                }
                className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700"
              >
                View Job Match History
              </button>

            </div>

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
          {skills.map((skill, index) => (
            <span
              key={`${skill}-${index}`}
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