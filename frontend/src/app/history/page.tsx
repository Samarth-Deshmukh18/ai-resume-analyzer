"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface AnalysisResult {
  overall_score: number;
  skills_score: number;
  projects_score: number;
  experience_score: number;
  education_score: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  skills_detected: string[];
  missing_sections: string[];
}

interface HistoryItem {
  analysis_id: number;
  resume_id: number;
  filename: string;
  score: number | null;
  summary: string | null;
  strengths: string | null;
  weaknesses: string | null;
  suggestions: string | null;
  skills_detected: string | null;
  missing_sections: string | null;
  scoring_version: string | null;
  result: AnalysisResult | null;
}

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000/api/v1";

export default function HistoryPage() {
  const router = useRouter();

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchHistory() {
      const token = localStorage.getItem("token");

      if (!token) {
        router.replace("/login");
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/analysis/`,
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
          throw new Error("Unable to load analysis history.");
        }

        const data: HistoryItem[] = await response.json();

        setHistory(data);
      } catch {
        if (!controller.signal.aborted) {
          setError(
            "Unable to load your history. Please try again."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchHistory();

    return () => controller.abort();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  const toggleAnalysis = (id: number) => {
    setExpandedId((previous) =>
      previous === id ? null : id
    );
  };

  const handleDelete = async (analysisId: number) => {
    if (deletingId !== null) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this analysis? " +
      "This action cannot be undone. " +
      "Your original resume will remain saved."
    );

    if (!confirmed) return;

    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/login");
      return;
    }

    setDeletingId(analysisId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/analysis/${analysisId}`,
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
        throw new Error("Failed to delete analysis.");
      }

      setHistory((previous) =>
        previous.filter(
          (item) => item.analysis_id !== analysisId
        )
      );

      setExpandedId((previous) =>
        previous === analysisId ? null : previous
      );

      setSuccess("Analysis deleted successfully.");

    } catch {
      setError(
        "Unable to delete the analysis. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-700";
    if (score >= 60) return "text-amber-700";
    return "text-red-700";
  };

  return (
    <main className="min-h-screen bg-zinc-100 px-5 py-8 text-zinc-900">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">
              Analysis History
            </h1>

            <p className="mt-2 text-sm text-zinc-600">
              Review and manage your previously analyzed resumes.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => router.push("/dashboard")}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
            >
              Dashboard
            </button>

            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>

        {loading && (
          <div className="rounded-xl bg-white p-8 text-center shadow-sm">
            Loading analysis history...
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-green-200 bg-green-50 p-5 text-green-700"
          >
            {success}
          </div>
        )}

        {!loading && !error && history.length === 0 && (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-xl font-semibold">
              No analyses yet
            </h2>

            <p className="mt-2 text-zinc-600">
              Upload your first resume to get started.
            </p>

            <button
              onClick={() => router.push("/dashboard")}
              className="mt-5 rounded-lg bg-black px-5 py-3 text-white"
            >
              Analyze Resume
            </button>
          </div>
        )}

        {!loading && history.length > 0 && (
          <>
            <div className="mb-6 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-zinc-600">
                Total Analyses
              </p>

              <p className="mt-1 text-3xl font-bold">
                {history.length}
              </p>
            </div>

            <div className="space-y-5">
              {history.map((item) => (
                <article
                  key={item.analysis_id}
                  className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-5 p-6">
                    <div className="min-w-0 flex-1">
                      <h2 className="break-all text-lg font-semibold">
                        {item.filename}
                      </h2>

                      <p className="mt-1 text-sm text-zinc-500">
                        Analysis #{item.analysis_id}
                      </p>

                      {item.scoring_version && (
                        <p className="mt-1 text-xs text-zinc-500">
                          Scoring version {item.scoring_version}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-center">
                        <p className="text-xs text-zinc-500">
                          Resume Score
                        </p>

                        <p
                          className={`text-2xl font-bold ${
                            item.score !== null
                              ? getScoreColor(item.score)
                              : "text-zinc-500"
                          }`}
                        >
                          {item.score !== null
                            ? `${item.score}/100`
                            : "--"}
                        </p>
                      </div>

                      <button
                        onClick={() =>
                          toggleAnalysis(item.analysis_id)
                        }
                        aria-expanded={
                          expandedId === item.analysis_id
                        }
                        className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100"
                      >
                        {expandedId === item.analysis_id
                          ? "Hide Details"
                          : "View Details"}
                      </button>

                      <button
                        onClick={() =>
                          handleDelete(item.analysis_id)
                        }
                        disabled={deletingId !== null}
                        className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingId === item.analysis_id
                          ? "Deleting..."
                          : "Delete"}
                      </button>
                    </div>
                  </div>

                  {expandedId === item.analysis_id && (
                    <div className="space-y-6 border-t border-zinc-200 bg-zinc-50 p-6">
                      {(item.result?.summary || item.summary) && (
                        <section>
                          <h3 className="mb-2 font-semibold">
                            Professional Summary
                          </h3>

                          <p className="leading-7 text-zinc-700">
                            {item.result?.summary || item.summary}
                          </p>
                        </section>
                      )}

                      {item.result && (
                        <section>
                          <h3 className="mb-4 font-semibold">
                            Score Breakdown
                          </h3>

                          {[
                            {
                              label: "Skills",
                              value: item.result.skills_score,
                            },
                            {
                              label: "Projects",
                              value: item.result.projects_score,
                            },
                            {
                              label: "Experience",
                              value: item.result.experience_score,
                            },
                            {
                              label: "Education",
                              value: item.result.education_score,
                            },
                          ].map(({ label, value }) => (
                            <div key={label} className="mb-4">
                              <div className="mb-1 flex justify-between text-sm">
                                <span>{label}</span>
                                <span>{value}%</span>
                              </div>

                              <div className="h-2.5 overflow-hidden rounded-full bg-zinc-200">
                                <div
                                  className="h-full rounded-full bg-green-600"
                                  style={{
                                    width: `${value}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </section>
                      )}

                      <FeedbackSection
                        title="Strengths"
                        content={
                          item.result?.strengths ||
                          item.strengths
                        }
                      />

                      <FeedbackSection
                        title="Weaknesses"
                        content={
                          item.result?.weaknesses ||
                          item.weaknesses
                        }
                      />

                      <FeedbackSection
                        title="AI Suggestions"
                        content={
                          item.result?.suggestions ||
                          item.suggestions
                        }
                      />

                      <FeedbackSection
                        title="Detected Skills"
                        content={
                          item.result?.skills_detected ||
                          item.skills_detected
                        }
                      />

                      <FeedbackSection
                        title="Missing Sections"
                        content={
                          item.result?.missing_sections ||
                          item.missing_sections
                        }
                      />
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
  content: string[] | string | null;
}) {
  const items = Array.isArray(content)
    ? content
    : (content || "")
        .split("\n")
        .map((item) => item.replace(/^-\s*/, "").trim())
        .filter(Boolean);

  if (items.length === 0) return null;

  return (
    <section>
      <h3 className="mb-3 font-semibold">{title}</h3>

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