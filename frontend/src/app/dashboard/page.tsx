"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL = "http://127.0.0.1:8000/api/v1";

async function getErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const data = await response.json();

    return typeof data.detail === "string"
      ? data.detail
      : fallback;
  } catch {
    return fallback;
  }
}

export default function DashboardPage() {
  const router = useRouter();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestInProgress = useRef(false);

  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const [resumeName, setResumeName] = useState("");
  const [score, setScore] = useState<number | null>(null);

  const [strengths, setStrengths] = useState("");
  const [weaknesses, setWeaknesses] = useState("");
  const [suggestions, setSuggestions] = useState("");

  const [skillsScore, setSkillsScore] =
    useState<number | null>(null);

  const [projectsScore, setProjectsScore] =
    useState<number | null>(null);

  const [experienceScore, setExperienceScore] =
    useState<number | null>(null);

  const [educationScore, setEducationScore] =
    useState<number | null>(null);

  // Authentication check

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/login");
    }
  }, [router]);

  // Logout

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  // Handle expired sessions

  const handleSessionExpired = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  // Upload and analyze resume

  const handleUpload = async () => {
    if (!file || requestInProgress.current) return;

    setError("");
    setStatus("");

    const token = localStorage.getItem("token");

    if (!token) {
      handleSessionExpired();
      return;
    }

    // Validate file extension

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setError("Please select a PDF or DOCX file.");
      return;
    }

    // Validate file size

    if (file.size > 5 * 1024 * 1024) {
      setError("Resume file size must not exceed 5 MB.");
      return;
    }

    if (file.size === 0) {
      setError("The selected file is empty.");
      return;
    }

    requestInProgress.current = true;

    setUploading(true);
    setStatus("Uploading resume...");

    // Reset previous analysis

    setResumeName("");
    setScore(null);
    setStrengths("");
    setWeaknesses("");
    setSuggestions("");

    setSkillsScore(null);
    setProjectsScore(null);
    setExperienceScore(null);
    setEducationScore(null);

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
        handleSessionExpired();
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

      if (
        !Number.isInteger(uploadData?.resume_id) ||
        uploadData.resume_id <= 0
      ) {
        throw new Error(
          "The server returned an invalid resume ID."
        );
      }

      setResumeName(uploadData.filename || file.name);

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
        handleSessionExpired();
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

      // Validate analysis response

      if (
        !result ||
        typeof result.overall_score !== "number" ||
        !Number.isFinite(result.overall_score) ||
        result.overall_score < 0 ||
        result.overall_score > 100
      ) {
        throw new Error(
          "The server returned an invalid analysis result."
        );
      }

      setScore(result.overall_score);

      setStrengths(
        Array.isArray(result.strengths)
          ? result.strengths.join("\n")
          : ""
      );

      setWeaknesses(
        Array.isArray(result.weaknesses)
          ? result.weaknesses.join("\n")
          : ""
      );

      setSuggestions(
        Array.isArray(result.suggestions)
          ? result.suggestions.join("\n")
          : ""
      );

      // Validate individual category scores

      const validPercentage = (value: unknown) =>
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 100
          ? value
          : null;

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
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );

    } finally {
      requestInProgress.current = false;
      setUploading(false);
    }
  };

  const scoreCategories = [
    { label: "Skills", value: skillsScore },
    { label: "Projects", value: projectsScore },
    { label: "Experience", value: experienceScore },
    { label: "Education", value: educationScore },
  ];

  return (
    <main className="min-h-screen bg-zinc-100 p-8">

      {/* Navigation buttons */}

      <div className="mb-4 flex flex-wrap justify-end gap-3">

        <button
          type="button"
          onClick={() => router.push("/job-match")}
          disabled={uploading}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          Job Match
        </button>

        <button
          type="button"
          onClick={() => router.push("/resumes")}
          disabled={uploading}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          My Resumes
        </button>

        <button
          type="button"
          onClick={() => router.push("/history")}
          disabled={uploading}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          Analysis History
        </button>

        <button
          type="button"
          onClick={handleLogout}
          disabled={uploading}
          className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50"
        >
          Logout
        </button>

      </div>

      {/* Dashboard heading */}

      <h1 className="text-3xl font-bold text-black">
        Welcome to Dashboard
      </h1>

      {/* Resume upload */}

      <div className="mt-8 rounded-xl bg-white p-6 shadow">

        <h2 className="text-xl font-semibold text-black">
          Upload Resume
        </h2>

        <p className="mt-2 text-sm text-zinc-600">
          Supported formats: PDF and DOCX. Maximum size: 5 MB.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx"
          disabled={uploading}
          onChange={(e) => {
            setFile(e.target.files?.[0] || null);
            setError("");
            setStatus("");
          }}
          className="hidden"
        />

        <div className="mt-4 flex flex-wrap gap-3">

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="rounded-lg border border-black px-4 py-2 text-black hover:bg-zinc-100 disabled:opacity-50"
          >
            Choose Resume
          </button>

          <button
            type="button"
            onClick={handleUpload}
            disabled={!file || uploading}
            className="rounded-lg bg-black px-4 py-2 text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
          >
            {uploading ? "Processing..." : "Upload Resume"}
          </button>

        </div>

        {/* Selected filename */}

        <p className="mt-3 break-all text-sm text-zinc-600">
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
            className={`mt-4 rounded-lg p-3 text-sm ${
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
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

      </div>

      {/* Overall resume score */}

      <div className="mt-8 rounded-xl bg-white p-6 shadow">

        <h2 className="text-xl font-semibold text-black">
          Resume Score
        </h2>

        <p className="mt-4 text-5xl font-bold text-black">
          {score !== null ? `${score}/100` : "--"}
        </p>

      </div>

      {/* ATS breakdown */}

      <div className="mt-8 rounded-xl bg-white p-6 shadow">

        <h2 className="mb-4 text-xl font-semibold text-black">
          ATS Breakdown
        </h2>

        {scoreCategories.map(({ label, value }) => (
          <div key={label} className="mb-4">

            <div className="mb-1 flex justify-between text-black">

              <span>{label}</span>

              <span>
                {value !== null ? `${value}%` : "--"}
              </span>

            </div>

            <div className="h-3 overflow-hidden rounded-full bg-zinc-200">

              {value !== null && (
                <div
                  className="h-3 rounded-full bg-green-600 transition-all duration-500"
                  style={{ width: `${value}%` }}
                />
              )}

            </div>

          </div>
        ))}

      </div>

      {/* Resume strengths */}

      <div className="mt-8 rounded-xl bg-white p-6 shadow">

        <h2 className="text-xl font-semibold text-black">
          Strengths
        </h2>

        <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-black">
          {strengths || "Upload a resume to see AI strengths."}
        </pre>

      </div>

      {/* Resume weaknesses */}

      <div className="mt-8 rounded-xl bg-white p-6 shadow">

        <h2 className="text-xl font-semibold text-black">
          Weaknesses
        </h2>

        <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-black">
          {weaknesses || "Upload a resume to see AI weaknesses."}
        </pre>

      </div>

      {/* AI suggestions */}

      <div className="mt-8 rounded-xl bg-white p-6 shadow">

        <h2 className="text-xl font-semibold text-black">
          AI Suggestions
        </h2>

        <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-black">
          {suggestions || "Upload a resume to receive AI suggestions."}
        </pre>

      </div>

    </main>
  );
}