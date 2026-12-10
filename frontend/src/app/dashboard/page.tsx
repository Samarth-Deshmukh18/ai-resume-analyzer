"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function DashboardPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [resumeName, setResumeName] = useState("");
  const [score, setScore] = useState<number | null>(null);

  const [strengths, setStrengths] = useState("");
  const [weaknesses, setWeaknesses] = useState("");
  const [suggestions, setSuggestions] = useState("");

  const [skillsScore, setSkillsScore] = useState(0);
  const [projectsScore, setProjectsScore] = useState(0);
  const [experienceScore, setExperienceScore] = useState(0);
  const [educationScore, setEducationScore] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) router.push("/login");
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.push("/login");
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    const token = localStorage.getItem("token");

    const uploadRes = await fetch(
      "http://127.0.0.1:8000/api/v1/resumes/upload",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      }
    );

    const uploadData = await uploadRes.json();
    setResumeName(uploadData.filename);

    const analysisRes = await fetch(
      `http://127.0.0.1:8000/api/v1/analysis/${uploadData.resume_id}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const analysisData = await analysisRes.json();

    setScore(analysisData.result.overall_score);
    setStrengths(analysisData.result.strengths.join("\n"));
    setWeaknesses(analysisData.result.weaknesses.join("\n"));
    setSuggestions(analysisData.result.suggestions.join("\n"));

    setSkillsScore(analysisData.result.skills_score ?? 0);
    setProjectsScore(analysisData.result.projects_score ?? 0);
    setExperienceScore(analysisData.result.experience_score ?? 0);
    setEducationScore(analysisData.result.education_score ?? 0);

    setUploading(false);
  };

  return (
    <main className="min-h-screen bg-zinc-100 p-8">
      <div className="mb-4 flex justify-end">
        <button
          onClick={handleLogout}
          className="rounded-lg bg-red-600 px-4 py-2 text-white"
        >
          Logout
        </button>
      </div>

      <h1 className="text-3xl font-bold text-black">
        Welcome to Dashboard
      </h1>

      <div className="mt-8 rounded-xl bg-white p-6 shadow">
        <h2 className="text-xl font-semibold text-black">
          Upload Resume
        </h2>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="hidden"
        />

        <div className="mt-4 flex gap-3">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="rounded-lg border border-black px-4 py-2 text-black"
          >
            Choose Resume
          </button>

          <button
            onClick={handleUpload}
            disabled={!file || uploading}
            className="rounded-lg bg-black px-4 py-2 text-white disabled:bg-zinc-400"
          >
            {uploading ? "Uploading..." : "Upload Resume"}
          </button>
        </div>

        <p className="mt-3 text-sm text-zinc-600">
          {resumeName || "No resume uploaded yet"}
        </p>
      </div>

      <div className="mt-8 rounded-xl bg-white p-6 shadow">
        <h2 className="text-xl font-semibold text-black">
          Resume Score
        </h2>
        <p className="mt-4 text-5xl font-bold text-black">
          {score ?? "--"}
        </p>
      </div>

      <div className="mt-8 rounded-xl bg-white p-6 shadow">
        <h2 className="mb-4 text-xl font-semibold text-black">
          ATS Breakdown
        </h2>

        {[
          ["Skills", skillsScore],
          ["Projects", projectsScore],
          ["Experience", experienceScore],
          ["Education", educationScore],
        ].map(([label, value]) => (
          <div key={label} className="mb-4">
            <div className="mb-1 flex justify-between text-black">
              <span>{label}</span>
              <span>{value}%</span>
            </div>

            <div className="h-3 rounded-full bg-zinc-200">
              <div
                className="h-3 rounded-full bg-green-600"
                style={{ width: `${value}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-xl bg-white p-6 shadow">
        <h2 className="text-xl font-semibold text-black">
          Strengths
        </h2>
        <pre className="mt-4 whitespace-pre-wrap text-black">
          {strengths || "Upload a resume to see AI strengths."}
        </pre>
      </div>

      <div className="mt-8 rounded-xl bg-white p-6 shadow">
        <h2 className="text-xl font-semibold text-black">
          Weaknesses
        </h2>
        <pre className="mt-4 whitespace-pre-wrap text-black">
          {weaknesses || "Upload a resume to see AI weaknesses."}
        </pre>
      </div>

      <div className="mt-8 rounded-xl bg-white p-6 shadow">
        <h2 className="text-xl font-semibold text-black">
          AI Suggestions
        </h2>
        <pre className="mt-4 whitespace-pre-wrap text-black">
          {suggestions || "Upload a resume to receive AI suggestions."}
        </pre>
      </div>
    </main>
  );
}