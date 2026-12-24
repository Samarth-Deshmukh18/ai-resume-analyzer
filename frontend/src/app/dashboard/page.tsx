"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000/api/v1";

// ----------------------------------------
// API error handling
// ----------------------------------------

async function getErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const data = await response.json();

    return typeof data?.detail === "string"
      ? data.detail
      : fallback;
  } catch {
    return fallback;
  }
}

// ----------------------------------------
// Validate percentage values
// ----------------------------------------

function validPercentage(
  value: unknown
): number | null {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  )
    ? value
    : null;
}

// ----------------------------------------
// Dashboard page
// ----------------------------------------

export default function DashboardPage() {
  const router = useRouter();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const requestInProgress = useRef(false);

  // User profile states

  const [firstName, setFirstName] = useState("");

  const [checkingSession, setCheckingSession] =
    useState(true);

  const [sessionError, setSessionError] =
    useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  // Resume upload states

  const [file, setFile] = useState<File | null>(null);

  const [uploading, setUploading] = useState(false);

  const [status, setStatus] = useState("");

  const [error, setError] = useState("");

  const [resumeName, setResumeName] = useState("");

  // Resume analysis states

  const [score, setScore] =
    useState<number | null>(null);

  const [strengths, setStrengths] = useState("");

  const [weaknesses, setWeaknesses] = useState("");

  const [suggestions, setSuggestions] = useState("");

  // ATS breakdown states

  const [skillsScore, setSkillsScore] =
    useState<number | null>(null);

  const [projectsScore, setProjectsScore] =
    useState<number | null>(null);

  const [experienceScore, setExperienceScore] =
    useState<number | null>(null);

  const [educationScore, setEducationScore] =
    useState<number | null>(null);

  // ----------------------------------------
  // Verify session and retrieve user details
  // ----------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    async function fetchUserProfile() {
      setCheckingSession(true);
      setSessionError("");

      try {
        const token = localStorage.getItem("token");

        if (
          !token ||
          token === "undefined" ||
          token === "null"
        ) {
          localStorage.removeItem("token");
          router.replace("/login");
          return;
        }

        const response = await fetch(
          `${API_URL}/auth/me`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (controller.signal.aborted) {
          return;
        }

        // Handle expired authentication

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          localStorage.removeItem("token");
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(
            "Unable to retrieve your account information."
          );
        }

        const data = await response.json();

        if (
          !data ||
          !Number.isInteger(data.id) ||
          typeof data.email !== "string"
        ) {
          throw new Error(
            "Invalid account information received."
          );
        }

        // Extract first name from full name

        const name =
          typeof data.full_name === "string"
            ? data.full_name.trim().split(/\s+/)[0]
            : "";

        if (!controller.signal.aborted) {
          setFirstName(name);
          setCheckingSession(false);
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setSessionError(
          err instanceof TypeError
            ? "Unable to connect to the server."
            : err instanceof Error
              ? err.message
              : "Unable to load your dashboard."
        );

        setCheckingSession(false);
      }
    }

    fetchUserProfile();

    return () => {
      controller.abort();
    };
  }, [router, refreshKey]);

  // ----------------------------------------
  // Logout and expired session handling
  // ----------------------------------------

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  // ----------------------------------------
  // Reset previous analysis
  // ----------------------------------------

  const resetAnalysis = () => {
    setResumeName("");
    setScore(null);

    setStrengths("");
    setWeaknesses("");
    setSuggestions("");

    setSkillsScore(null);
    setProjectsScore(null);
    setExperienceScore(null);
    setEducationScore(null);
  };

  // ----------------------------------------
  // Upload and analyze resume
  // ----------------------------------------

  const handleUpload = async () => {
    if (!file || requestInProgress.current) {
      return;
    }

    setError("");
    setStatus("");

    const token = localStorage.getItem("token");

    if (!token) {
      handleLogout();
      return;
    }

    // Validate file extension

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setError("Please select a PDF or DOCX file.");
      return;
    }

    // Validate file size

    if (file.size > 5 * 1024 * 1024) {
      setError(
        "Resume file size must not exceed 5 MB."
      );
      return;
    }

    if (file.size === 0) {
      setError("The selected file is empty.");
      return;
    }

    // Prevent simultaneous requests

    requestInProgress.current = true;

    setUploading(true);

    setStatus("Uploading resume...");

    resetAnalysis();

    try {
      const formData = new FormData();

      formData.append("file", file);

      // Upload resume to backend

      const uploadRes = await fetch(
        `${API_URL}/resumes/upload`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      if (uploadRes.status === 401) {
        handleLogout();
        return;
      }

      if (!uploadRes.ok) {
        throw new Error(
          await getErrorMessage(
            uploadRes,
            "Resume upload failed. Please try again."
          )
        );
      }

      const uploadData = await uploadRes.json();

      // Validate uploaded resume ID

      if (
        !Number.isInteger(uploadData?.resume_id) ||
        uploadData.resume_id <= 0
      ) {
        throw new Error(
          "The server returned an invalid resume ID."
        );
      }

      setResumeName(
        uploadData.filename || file.name
      );

      // Handle duplicate resumes

      setStatus(
        uploadData.duplicate
          ? "Existing resume found. Checking saved analysis..."
          : "Analyzing resume..."
      );

      // Request resume analysis

      const analysisRes = await fetch(
        `${API_URL}/analysis/${uploadData.resume_id}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (analysisRes.status === 401) {
        handleLogout();
        return;
      }

      if (!analysisRes.ok) {
        throw new Error(
          await getErrorMessage(
            analysisRes,
            "Resume analysis failed. Please try again."
          )
        );
      }

      const analysisData = await analysisRes.json();

      const result = analysisData?.result;

      // Validate overall score

      const overallScore = validPercentage(
        result?.overall_score
      );

      if (!result || overallScore === null) {
        throw new Error(
          "The server returned an invalid analysis result."
        );
      }

      setScore(overallScore);

      // Retrieve strengths

      setStrengths(
        Array.isArray(result.strengths)
          ? result.strengths.join("\n")
          : ""
      );

      // Retrieve weaknesses

      setWeaknesses(
        Array.isArray(result.weaknesses)
          ? result.weaknesses.join("\n")
          : ""
      );

      // Retrieve AI suggestions

      setSuggestions(
        Array.isArray(result.suggestions)
          ? result.suggestions.join("\n")
          : ""
      );

      // Retrieve category scores

      setSkillsScore(
        validPercentage(result.skills_score)
      );

      setProjectsScore(
        validPercentage(result.projects_score)
      );

      setExperienceScore(
        validPercentage(result.experience_score)
      );

      setEducationScore(
        validPercentage(result.education_score)
      );

      // Display success notification

      setStatus(
        analysisData.cached
          ? "Saved analysis retrieved successfully."
          : "Resume analyzed successfully."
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
      setUploading(false);
    }
  };

  // ----------------------------------------
  // ATS categories
  // ----------------------------------------

  const scoreCategories = [
    {
      label: "Skills",
      value: skillsScore,
    },
    {
      label: "Projects",
      value: projectsScore,
    },
    {
      label: "Experience",
      value: experienceScore,
    },
    {
      label: "Education",
      value: educationScore,
    },
  ];

  // ----------------------------------------
  // Session loading screen
  // ----------------------------------------

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-100">
        <p
          role="status"
          className="text-sm text-zinc-600"
        >
          Loading your dashboard...
        </p>
      </main>
    );
  }

  // ----------------------------------------
  // Session error screen
  // ----------------------------------------

  if (sessionError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-5">

        <div className="w-full max-w-md rounded-xl bg-white p-8 text-center shadow-sm">

          <h1 className="text-xl font-semibold text-black">
            Unable to load dashboard
          </h1>

          <p
            role="alert"
            className="mt-3 text-sm text-red-600"
          >
            {sessionError}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">

            <button
              type="button"
              onClick={() =>
                setRefreshKey((previous) => previous + 1)
              }
              className="rounded-lg bg-zinc-900 px-5 py-2 text-sm text-white hover:bg-zinc-700"
            >
              Try Again
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-zinc-300 px-5 py-2 text-sm text-zinc-900 hover:bg-zinc-100"
            >
              Logout
            </button>

          </div>

        </div>

      </main>
    );
  }

  // ----------------------------------------
  // Dashboard layout
  // ----------------------------------------

  return (
    <main className="min-h-screen bg-zinc-100 px-5 py-8 text-zinc-900 sm:px-8">

      <div className="mx-auto max-w-6xl">

        {/* Dashboard header */}

        <header className="mb-8 flex flex-wrap items-center justify-between gap-5">

          {/* Personalized greeting */}

          <div>
            <h1 className="break-words text-3xl font-bold text-black">
              {firstName
                ? `Welcome back, ${firstName}`
                : "Welcome back"}
            </h1>

            <p className="mt-2 text-sm text-zinc-600">
              Analyze your resume and explore job matches.
            </p>
          </div>

          {/* Navigation buttons */}

          <nav
            aria-label="Dashboard navigation"
            className="flex flex-wrap gap-3"
          >

            {/* Job Match */}

            <button
              type="button"
              onClick={() => router.push("/job-match")}
              disabled={uploading}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
            >
              Job Match
            </button>

            {/* My Resumes */}

            <button
              type="button"
              onClick={() => router.push("/resumes")}
              disabled={uploading}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
            >
              My Resumes
            </button>

            {/* Analysis History */}

            <button
              type="button"
              onClick={() => router.push("/history")}
              disabled={uploading}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
            >
              Analysis History
            </button>

            {/* Profile and Settings */}

            <button
              type="button"
              onClick={() => router.push("/profile")}
              disabled={uploading}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
            >
              Profile
            </button>

            {/* Logout */}

            <button
              type="button"
              onClick={handleLogout}
              disabled={uploading}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              Logout
            </button>

          </nav>

        </header>

        {/* Resume upload */}

        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

          <h2 className="text-xl font-semibold text-black">
            Upload Resume
          </h2>

          <p className="mt-2 text-sm text-zinc-600">
            Supported formats: PDF and DOCX.
            Maximum size: 5 MB.
          </p>

          {/* Hidden file input */}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            disabled={uploading}
            onChange={(event) => {
              setFile(event.target.files?.[0] || null);
              setError("");
              setStatus("");
              resetAnalysis();
            }}
            className="hidden"
          />

          {/* Upload action buttons */}

          <div className="mt-5 flex flex-wrap gap-3">

            <button
              type="button"
              onClick={() =>
                fileInputRef.current?.click()
              }
              disabled={uploading}
              className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-medium text-black hover:bg-zinc-100 disabled:opacity-50"
            >
              Choose Resume
            </button>

            <button
              type="button"
              onClick={handleUpload}
              disabled={!file || uploading}
              className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400"
            >
              {uploading
                ? "Processing..."
                : "Upload Resume"}
            </button>

          </div>

          {/* Selected filename */}

          <p className="mt-4 break-all text-sm text-zinc-600">
            {file
              ? `Selected: ${file.name}`
              : "No resume selected"}
          </p>

          {/* Uploaded filename */}

          {resumeName && (
            <p className="mt-2 break-all text-sm text-zinc-600">
              Uploaded: {resumeName}
            </p>
          )}

          {/* Status notification */}

          {status && (
            <p
              role="status"
              className={`mt-4 rounded-lg p-4 text-sm ${
                uploading
                  ? "bg-blue-50 text-blue-700"
                  : "bg-green-50 text-green-700"
              }`}
            >
              {status}
            </p>
          )}

          {/* Error notification */}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </p>
          )}

        </section>

        {/* Overall resume score */}

        <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

          <h2 className="text-xl font-semibold text-black">
            Resume Score
          </h2>

          <p className="mt-4 text-5xl font-bold text-black">
            {score !== null
              ? `${score}/100`
              : "--"}
          </p>

        </section>

        {/* ATS breakdown */}

        <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

          <h2 className="mb-5 text-xl font-semibold text-black">
            ATS Breakdown
          </h2>

          <div className="space-y-5">

            {scoreCategories.map(({ label, value }) => (
              <div key={label}>

                <div className="mb-2 flex justify-between text-sm font-medium text-zinc-900">

                  <span>{label}</span>

                  <span>
                    {value !== null
                      ? `${value}%`
                      : "--"}
                  </span>

                </div>

                <div
                  role="progressbar"
                  aria-label={label}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={value ?? undefined}
                  className="h-3 overflow-hidden rounded-full bg-zinc-200"
                >

                  {value !== null && (
                    <div
                      className="h-3 rounded-full bg-green-600 transition-all duration-500"
                      style={{
                        width: `${value}%`,
                      }}
                    />
                  )}

                </div>

              </div>
            ))}

          </div>

        </section>

        {/* Resume strengths */}

        <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

          <h2 className="text-xl font-semibold text-black">
            Strengths
          </h2>

          <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-sm leading-7 text-zinc-700">
            {strengths ||
              "Upload a resume to see AI strengths."}
          </pre>

        </section>

        {/* Resume weaknesses */}

        <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

          <h2 className="text-xl font-semibold text-black">
            Weaknesses
          </h2>

          <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-sm leading-7 text-zinc-700">
            {weaknesses ||
              "Upload a resume to see AI weaknesses."}
          </pre>

        </section>

        {/* AI suggestions */}

        <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">

          <h2 className="text-xl font-semibold text-black">
            AI Suggestions
          </h2>

          <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-sm leading-7 text-zinc-700">
            {suggestions ||
              "Upload a resume to receive AI suggestions."}
          </pre>

        </section>

      </div>

    </main>
  );
}