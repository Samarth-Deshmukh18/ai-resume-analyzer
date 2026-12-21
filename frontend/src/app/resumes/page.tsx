"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL = "http://127.0.0.1:8000/api/v1";

interface Resume {
  id: number;
  filename: string;
  file_path: string;
  extracted_text: string | null;
}

interface Analysis {
  analysis_id: number;
  resume_id: number;
  score: number | null;
  summary: string | null;
  strengths: string | null;
  weaknesses: string | null;
  suggestions: string | null;
  skills_detected: string | null;
  missing_sections: string | null;
  scoring_version: string | null;
}

export default function ResumesPage() {
  const router = useRouter();

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [selectedResumeId, setSelectedResumeId] =
    useState<number | null>(null);

  const [analysis, setAnalysis] =
    useState<Analysis | null>(null);

  const [loadingAnalysis, setLoadingAnalysis] =
    useState(false);

  const [analysisError, setAnalysisError] =
    useState("");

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
          throw new Error("Unable to retrieve resumes.");
        }

        const data: Resume[] = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid resume data.");
        }

        setResumes(data);

      } catch {
        if (!controller.signal.aborted) {
          setError(
            "Unable to load your resumes. Please try again."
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

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  const handleViewAnalysis = async (resumeId: number) => {
    if (loadingAnalysis) return;

    if (selectedResumeId === resumeId) {
      setSelectedResumeId(null);
      setAnalysis(null);
      setAnalysisError("");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/login");
      return;
    }

    setSelectedResumeId(resumeId);
    setAnalysis(null);
    setAnalysisError("");
    setLoadingAnalysis(true);

    try {
      const response = await fetch(
        `${API_URL}/analysis/${resumeId}`,
        {
          method: "GET",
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

      if (response.status === 404) {
        setAnalysisError(
          "No saved analysis is available for this resume."
        );
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to retrieve analysis.");
      }

      const data: Analysis = await response.json();

      setAnalysis(data);

    } catch {
      setAnalysisError(
        "Unable to load the analysis. Please try again."
      );
    } finally {
      setLoadingAnalysis(false);
    }
  };

  const filteredResumes = resumes.filter((resume) =>
    resume.filename
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  const getFileType = (filename: string) => {
    return filename.split(".").pop()?.toUpperCase() || "FILE";
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-700";
    if (score >= 60) return "text-amber-700";
    return "text-red-700";
  };

  return (
    <main className="min-h-screen bg-zinc-100 px-5 py-8 text-zinc-900">
      <div className="mx-auto max-w-6xl">

        {/* Header */}

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">
              My Resumes
            </h1>

            <p className="mt-2 text-sm text-zinc-600">
              Manage your uploaded resumes and review their analyses.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => router.push("/dashboard")}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
            >
              Dashboard
            </button>

            <button
              onClick={() => router.push("/history")}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50"
            >
              Analysis History
            </button>

            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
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

        {/* Error message */}

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
          >
            {error}
          </div>
        )}

        {/* Empty state */}

        {!loading && !error && resumes.length === 0 && (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-xl font-semibold">
              No resumes uploaded yet
            </h2>

            <p className="mt-2 text-zinc-600">
              Upload your first resume to get started.
            </p>

            <button
              onClick={() => router.push("/dashboard")}
              className="mt-5 rounded-lg bg-black px-5 py-3 text-white hover:bg-zinc-800"
            >
              Upload Resume
            </button>
          </div>
        )}

        {/* Resume management */}

        {!loading && !error && resumes.length > 0 && (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div>
                <p className="text-sm text-zinc-600">
                  Total Resumes
                </p>

                <p className="mt-1 text-3xl font-bold">
                  {resumes.length}
                </p>
              </div>

              <button
                onClick={() => router.push("/dashboard")}
                className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700"
              >
                Upload New Resume
              </button>
            </div>

            {/* Search */}

            <div className="mb-6">
              <input
                type="search"
                placeholder="Search resumes by filename..."
                aria-label="Search resumes by filename"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                className="w-full rounded-xl border border-zinc-300 bg-white px-5 py-3 text-zinc-900 shadow-sm outline-none placeholder:text-zinc-500 focus:border-zinc-900"
              />
            </div>

            {filteredResumes.length === 0 && (
              <div className="rounded-xl bg-white p-8 text-center text-zinc-600 shadow-sm">
                No matching resumes found.
              </div>
            )}

            {/* Resume list */}

            <div className="space-y-5">
              {filteredResumes.map((resume) => (
                <article
                  key={resume.id}
                  className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-5 p-6">

                    <div className="flex min-w-0 flex-1 items-center gap-4">

                      <div
                        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          getFileType(resume.filename) === "PDF"
                            ? "bg-red-100 text-red-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {getFileType(resume.filename)}
                      </div>

                      <div className="min-w-0">
                        <h2 className="break-all text-lg font-semibold">
                          {resume.filename}
                        </h2>

                        <p className="mt-1 text-sm text-zinc-500">
                          Resume #{resume.id}
                        </p>

                        <p
                          className={`mt-1 text-xs font-medium ${
                            resume.extracted_text?.trim()
                              ? "text-green-700"
                              : "text-amber-700"
                          }`}
                        >
                          {resume.extracted_text?.trim()
                            ? "Text extracted successfully"
                            : "Text unavailable"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() =>
                          handleViewAnalysis(resume.id)
                        }
                        disabled={loadingAnalysis}
                        aria-expanded={
                          selectedResumeId === resume.id
                        }
                        className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-50"
                      >
                        {selectedResumeId === resume.id
                          ? "Hide Analysis"
                          : "View Analysis"}
                      </button>
                    </div>
                  </div>

                  {/* Saved analysis */}

                  {selectedResumeId === resume.id && (
                    <div className="border-t border-zinc-200 bg-zinc-50 p-6">

                      {loadingAnalysis && (
                        <p className="text-sm text-zinc-600">
                          Loading saved analysis...
                        </p>
                      )}

                      {analysisError && (
                        <p
                          role="alert"
                          className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800"
                        >
                          {analysisError}
                        </p>
                      )}

                      {!loadingAnalysis && analysis && (
                        <div className="space-y-6">

                          <div>
                            <p className="text-sm text-zinc-600">
                              Latest Resume Score
                            </p>

                            <p
                              className={`mt-2 text-4xl font-bold ${
                                analysis.score !== null
                                  ? getScoreColor(analysis.score)
                                  : "text-zinc-500"
                              }`}
                            >
                              {analysis.score !== null
                                ? `${analysis.score}/100`
                                : "--"}
                            </p>

                            {analysis.scoring_version && (
                              <p className="mt-2 text-xs text-zinc-500">
                                Scoring version {analysis.scoring_version}
                              </p>
                            )}
                          </div>

                          {analysis.summary && (
                            <section>
                              <h3 className="mb-2 font-semibold">
                                Professional Summary
                              </h3>

                              <p className="leading-7 text-zinc-700">
                                {analysis.summary}
                              </p>
                            </section>
                          )}

                          <FeedbackSection
                            title="Strengths"
                            content={analysis.strengths}
                          />

                          <FeedbackSection
                            title="Weaknesses"
                            content={analysis.weaknesses}
                          />

                          <FeedbackSection
                            title="AI Suggestions"
                            content={analysis.suggestions}
                          />

                          <FeedbackSection
                            title="Detected Skills"
                            content={analysis.skills_detected}
                          />

                          <FeedbackSection
                            title="Missing Sections"
                            content={analysis.missing_sections}
                          />

                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}


function FeedbackSection({
  title,
  content,
}: {
  title: string;
  content: string | null;
}) {
  const items = (content || "")
    .split("\n")
    .map((item) =>
      item.replace(/^-\s*/, "").trim()
    )
    .filter(Boolean);

  if (items.length === 0) return null;

  return (
    <section>
      <h3 className="mb-3 font-semibold">
        {title}
      </h3>

      <ul className="list-disc space-y-2 pl-5 text-zinc-700">
        {items.map((item, index) => (
          <li key={index} className="leading-6">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}