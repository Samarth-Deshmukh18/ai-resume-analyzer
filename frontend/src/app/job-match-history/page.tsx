"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000/api/v1";

interface MatchBreakdown {
  total_job_skills: number;
  total_matching_skills: number;
  total_missing_skills: number;
  skill_coverage_percentage: number;
}

interface MatchResult {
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
  breakdown?: MatchBreakdown;
}

interface JobMatch {
  job_match_id: number;
  resume_id: number;
  filename: string;
  job_description: string;
  match_score: number | null;
  matching_skills: string | null;
  missing_skills: string | null;
  experience_alignment: string | null;
  suggestions: string | null;
  scoring_version?: string | null;
  result?: MatchResult | null;
}

function parseList(
  value: string | string[] | null | undefined
): string[] {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value
      .filter((item) => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return value
    .split("\n")
    .map((item) => item.replace(/^[-•]\s*/, "").trim())
    .filter(Boolean);
}

function getScoreColor(score: number | null) {
  if (score === null) return "text-zinc-500";
  if (score >= 80) return "text-green-700";
  if (score >= 60) return "text-amber-700";

  return "text-red-600";
}

function getProgressColor(score: number) {
  if (score >= 80) return "bg-green-600";
  if (score >= 60) return "bg-amber-500";

  return "bg-red-500";
}

function getScore(match: JobMatch) {
  return match.result?.match_score ?? match.match_score ?? null;
}

function SkillList({
  title,
  skills,
  color,
  emptyMessage,
}: {
  title: string;
  skills: string[];
  color: string;
  emptyMessage: string;
}) {
  return (
    <div>
      <h4 className="mb-3 font-semibold text-black">
        {title}
      </h4>

      {skills.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {skills.map((skill, index) => (
            <span
              key={`${skill}-${index}`}
              className={`rounded-full px-3 py-1.5 text-sm ${color}`}
            >
              {skill}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-zinc-500">
          {emptyMessage}
        </p>
      )}
    </div>
  );
}

export default function JobMatchHistoryPage() {
  const router = useRouter();

  const [matches, setMatches] = useState<JobMatch[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [scoreFilter, setScoreFilter] = useState("all");

  const [expandedId, setExpandedId] = useState<number | null>(
    null
  );

  const [deletingId, setDeletingId] = useState<number | null>(
    null
  );

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const fetchHistory = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        router.replace("/login");
        return;
      }

      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/job-match/`,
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
            "Failed to load job match history."
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error(
            "Invalid job match history response."
          );
        }

        if (!controller.signal.aborted) {
          setMatches(data);
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to connect to the server."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      controller.abort();
    };
  }, [router, refreshKey]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  const toggleDetails = (id: number) => {
    setExpandedId((previous) =>
      previous === id ? null : id
    );
  };

  const handleDelete = async (match: JobMatch) => {
    if (deletingId !== null) return;

    const confirmed = window.confirm(
      `Delete Job Match #${match.job_match_id}?\n\n` +
        `Resume: ${match.filename}\n\n` +
        "This will permanently delete this saved job match.\n" +
        "Your uploaded resume and resume analysis will remain.\n\n" +
        "This action cannot be undone."
    );

    if (!confirmed) return;

    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/login");
      return;
    }

    setDeletingId(match.job_match_id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/job-match/${match.job_match_id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        localStorage.removeItem("token");
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => null);

        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Failed to delete job match."
        );
      }

      setMatches((previous) =>
        previous.filter(
          (item) =>
            item.job_match_id !== match.job_match_id
        )
      );

      if (expandedId === match.job_match_id) {
        setExpandedId(null);
      }

      setSuccess("Job match deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete job match."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const filteredMatches = matches.filter((match) => {
    const query = searchQuery.trim().toLowerCase();

    const score = getScore(match);

    const searchableText = [
      match.filename,
      match.job_description,
      match.job_match_id.toString(),
      ...parseList(
        match.result?.matching_skills ??
          match.matching_skills
      ),
      ...parseList(
        match.result?.missing_skills ??
          match.missing_skills
      ),
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchableText.includes(query);

    let matchesScore = true;

    if (scoreFilter === "high") {
      matchesScore = score !== null && score >= 80;
    }

    if (scoreFilter === "moderate") {
      matchesScore =
        score !== null && score >= 60 && score < 80;
    }

    if (scoreFilter === "low") {
      matchesScore = score !== null && score < 60;
    }

    return matchesSearch && matchesScore;
  });

  const validScores = matches
    .map(getScore)
    .filter((score): score is number => score !== null);

  const averageScore =
    validScores.length > 0
      ? Math.round(
          validScores.reduce(
            (total, score) => total + score,
            0
          ) / validScores.length
        )
      : null;

  const highestScore =
    validScores.length > 0
      ? Math.max(...validScores)
      : null;

  return (
    <main className="min-h-screen bg-zinc-100 px-4 py-8 text-black sm:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold">
              Job Match History
            </h1>

            <p className="mt-2 text-sm text-zinc-600">
              Review and manage your previous job description
              matches.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => router.push("/dashboard")}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white hover:bg-black"
            >
              Dashboard
            </button>

            <button
              onClick={() => router.push("/job-match")}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm hover:bg-zinc-50"
            >
              New Job Match
            </button>

            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Error message */}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
          >
            <p>{error}</p>

            <button
              onClick={() =>
                setRefreshKey((previous) => previous + 1)
              }
              disabled={loading || deletingId !== null}
              className="mt-3 rounded-lg border border-red-300 px-4 py-2 text-sm hover:bg-red-100 disabled:opacity-50"
            >
              Retry loading history
            </button>
          </div>
        )}

        {/* Success message */}

        {success && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-green-200 bg-green-50 p-5 text-green-700"
          >
            {success}
          </div>
        )}

        {/* Loading state */}

        {loading ? (
          <div className="rounded-xl bg-white p-10 text-center shadow">
            <p className="text-zinc-600">
              Loading job match history...
            </p>
          </div>
        ) : (
          <>
            {/* Statistics */}

            <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-zinc-600">
                  Total Job Matches
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {matches.length}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-zinc-600">
                  Average Match Score
                </p>

                <p
                  className={`mt-2 text-3xl font-bold ${getScoreColor(
                    averageScore
                  )}`}
                >
                  {averageScore !== null
                    ? `${averageScore}%`
                    : "--"}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-zinc-600">
                  Highest Match Score
                </p>

                <p
                  className={`mt-2 text-3xl font-bold ${getScoreColor(
                    highestScore
                  )}`}
                >
                  {highestScore !== null
                    ? `${highestScore}%`
                    : "--"}
                </p>
              </div>
            </div>

            {/* Search and filters */}

            {matches.length > 0 && (
              <div className="mb-6 flex flex-col gap-4 sm:flex-row">
                <input
                  type="search"
                  aria-label="Search job matches"
                  placeholder="Search by resume, job description or skill..."
                  value={searchQuery}
                  onChange={(event) =>
                    setSearchQuery(event.target.value)
                  }
                  className="min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-black shadow-sm outline-none focus:border-black"
                />

                <select
                  aria-label="Filter by match score"
                  value={scoreFilter}
                  onChange={(event) =>
                    setScoreFilter(event.target.value)
                  }
                  className="rounded-xl border border-zinc-300 bg-white px-4 py-3 shadow-sm outline-none focus:border-black"
                >
                  <option value="all">All Scores</option>
                  <option value="high">80% and above</option>
                  <option value="moderate">60% to 79%</option>
                  <option value="low">Below 60%</option>
                </select>
              </div>
            )}

            {matches.length > 0 && (
              <p className="mb-5 text-sm text-zinc-500">
                Showing {filteredMatches.length} of{" "}
                {matches.length} job matches
              </p>
            )}

            {/* Empty state */}

            {matches.length === 0 && !error && (
              <div className="rounded-xl bg-white p-10 text-center shadow">
                <h2 className="text-xl font-semibold">
                  No job matches yet
                </h2>

                <p className="mt-3 text-zinc-600">
                  Compare your resume with a job description
                  to get started.
                </p>

                <button
                  onClick={() => router.push("/job-match")}
                  className="mt-6 rounded-lg bg-black px-5 py-3 text-white hover:bg-zinc-800"
                >
                  Analyze Job Match
                </button>
              </div>
            )}

            {/* No search results */}

            {matches.length > 0 &&
              filteredMatches.length === 0 && (
                <div className="rounded-xl bg-white p-10 text-center shadow">
                  <h2 className="text-lg font-semibold">
                    No matching results
                  </h2>

                  <p className="mt-2 text-zinc-600">
                    Try another search term or score filter.
                  </p>

                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setScoreFilter("all");
                    }}
                    className="mt-5 rounded-lg bg-black px-4 py-2 text-white"
                  >
                    Clear Filters
                  </button>
                </div>
              )}

            {/* Job match cards */}

            <div className="space-y-5">
              {filteredMatches.map((match) => {
                const result = match.result;

                const score = getScore(match);

                const matchingSkills = parseList(
                  result?.matching_skills ??
                    match.matching_skills
                );

                const missingSkills = parseList(
                  result?.missing_skills ??
                    match.missing_skills
                );

                const additionalSkills = parseList(
                  result?.additional_skills
                );

                const suggestions = parseList(
                  result?.suggestions ?? match.suggestions
                );

                const alignment =
                  result?.experience_alignment ??
                  match.experience_alignment;

                const scoringVersion =
                  result?.scoring_version ??
                  match.scoring_version;

                const expanded =
                  expandedId === match.job_match_id;

                return (
                  <article
                    key={match.job_match_id}
                    className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
                  >
                    {/* Card header */}

                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <h2 className="break-words text-lg font-semibold">
                          {match.filename}
                        </h2>

                        <p className="mt-2 text-sm text-zinc-500">
                          Job Match #{match.job_match_id}
                          {" · "}
                          Resume #{match.resume_id}
                        </p>

                        {scoringVersion && (
                          <p className="mt-1 text-xs text-zinc-500">
                            Scoring version {scoringVersion}
                          </p>
                        )}

                        <p className="mt-3 line-clamp-2 break-words text-sm leading-6 text-zinc-600">
                          {match.job_description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4">
                        <div>
                          <p className="text-xs text-zinc-500">
                            Match Score
                          </p>

                          <p
                            className={`text-2xl font-bold ${getScoreColor(
                              score
                            )}`}
                          >
                            {score !== null
                              ? `${score}%`
                              : "--"}
                          </p>
                        </div>

                        <button
                          onClick={() =>
                            toggleDetails(match.job_match_id)
                          }
                          aria-expanded={expanded}
                          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100"
                        >
                          {expanded
                            ? "Hide Details"
                            : "View Details"}
                        </button>

                        <button
                          onClick={() => handleDelete(match)}
                          disabled={deletingId !== null}
                          className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deletingId === match.job_match_id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </div>

                    {/* Expanded details */}

                    {expanded && (
                      <div className="mt-6 space-y-7 border-t border-zinc-200 pt-6">
                        {/* Match score */}

                        {score !== null && (
                          <div>
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                              <h3 className="font-semibold">
                                Job Match Score
                              </h3>

                              <span
                                className={`font-semibold ${getScoreColor(
                                  score
                                )}`}
                              >
                                {score}%
                                {result?.match_level
                                  ? ` — ${result.match_level}`
                                  : ""}
                              </span>
                            </div>

                            <div
                              role="progressbar"
                              aria-label="Job match score"
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={score}
                              className="h-3 overflow-hidden rounded-full bg-zinc-200"
                            >
                              <div
                                className={`h-full rounded-full ${getProgressColor(
                                  score
                                )}`}
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.max(0, score)
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Skill statistics */}

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          <div className="rounded-xl bg-zinc-100 p-4">
                            <p className="text-sm text-zinc-600">
                              Recognized Job Skills
                            </p>

                            <p className="mt-2 text-2xl font-bold">
                              {result?.breakdown
                                ?.total_job_skills ??
                                matchingSkills.length +
                                  missingSkills.length}
                            </p>
                          </div>

                          <div className="rounded-xl bg-green-50 p-4">
                            <p className="text-sm text-green-700">
                              Matching Skills
                            </p>

                            <p className="mt-2 text-2xl font-bold text-green-700">
                              {matchingSkills.length}
                            </p>
                          </div>

                          <div className="rounded-xl bg-red-50 p-4">
                            <p className="text-sm text-red-700">
                              Missing Skills
                            </p>

                            <p className="mt-2 text-2xl font-bold text-red-700">
                              {missingSkills.length}
                            </p>
                          </div>
                        </div>

                        {/* Job description */}

                        <div>
                          <h4 className="mb-3 font-semibold">
                            Job Description
                          </h4>

                          <p className="whitespace-pre-wrap break-words rounded-xl bg-zinc-50 p-4 text-sm leading-7 text-zinc-700">
                            {match.job_description}
                          </p>
                        </div>

                        {/* Skills */}

                        <SkillList
                          title="Matching Skills"
                          skills={matchingSkills}
                          color="bg-green-100 text-green-800"
                          emptyMessage="No matching skills recorded."
                        />

                        <SkillList
                          title="Skills Not Found in Your Resume"
                          skills={missingSkills}
                          color="bg-red-100 text-red-800"
                          emptyMessage="No missing skills recorded."
                        />

                        <SkillList
                          title="Additional Skills in Your Resume"
                          skills={additionalSkills}
                          color="bg-blue-100 text-blue-800"
                          emptyMessage="No additional skills recorded."
                        />

                        {/* Experience alignment */}

                        <div>
                          <h4 className="mb-3 font-semibold">
                            Experience Alignment
                          </h4>

                          <p className="whitespace-pre-wrap break-words text-sm leading-7 text-zinc-700">
                            {alignment ||
                              "Experience alignment unavailable."}
                          </p>
                        </div>

                        {/* AI recommendations */}

                        <div>
                          <h4 className="mb-3 font-semibold">
                            AI Recommendations
                          </h4>

                          {suggestions.length > 0 ? (
                            <ol className="list-decimal space-y-3 pl-5 text-sm leading-7 text-zinc-700">
                              {suggestions.map(
                                (suggestion, index) => (
                                  <li
                                    key={index}
                                    className="break-words pl-1"
                                  >
                                    {suggestion}
                                  </li>
                                )
                              )}
                            </ol>
                          ) : (
                            <p className="text-sm text-zinc-500">
                              No recommendations available.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}