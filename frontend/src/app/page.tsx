"use client";

import { useState } from "react";
import Link from "next/link";

import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  ChartNoAxesColumnIncreasing,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  FileCheck2,
  FileText,
  FileUp,
  History,
  Lightbulb,
  Menu,
  ScanText,
  Sparkles,
  Target,
  X,
} from "lucide-react";

// ==========================================
// Navigation
// ==========================================

const navigation = [
  {
    label: "Features",
    href: "#features",
  },
  {
    label: "How it works",
    href: "#how-it-works",
  },
  {
    label: "About",
    href: "#about",
  },
];

// ==========================================
// Features
// ==========================================

const features = [
  {
    icon: ScanText,
    title: "Resume Analysis",
    description:
      "Review your resume structure, skills, education, projects and achievements.",
    style: "bg-teal-50 text-teal-700",
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    title: "Score Breakdown",
    description:
      "Understand how individual sections contribute to your resume assessment.",
    style: "bg-cyan-50 text-cyan-700",
  },
  {
    icon: Sparkles,
    title: "AI Feedback",
    description:
      "Discover your strengths, weaknesses and practical ways to improve your resume.",
    style: "bg-emerald-50 text-emerald-700",
  },
  {
    icon: BriefcaseBusiness,
    title: "Job Matching",
    description:
      "Compare your resume with a job description and measure recognized skill coverage.",
    style: "bg-cyan-50 text-cyan-700",
  },
  {
    icon: Target,
    title: "Skill Gap Analysis",
    description:
      "Identify skills mentioned in job descriptions that are missing from your resume.",
    style: "bg-teal-50 text-teal-700",
  },
  {
    icon: History,
    title: "Analysis History",
    description:
      "Access previous analyses and job matches from your personal dashboard.",
    style: "bg-emerald-50 text-emerald-700",
  },
];

// ==========================================
// How it works
// ==========================================

const steps = [
  {
    number: "01",
    icon: FileUp,
    title: "Upload your resume",
    description:
      "Choose a PDF or DOCX resume from your device. Files up to 5 MB are supported.",
  },
  {
    number: "02",
    icon: ScanText,
    title: "Get your analysis",
    description:
      "Our scoring engine evaluates your resume while AI generates personalized feedback.",
  },
  {
    number: "03",
    icon: Lightbulb,
    title: "Make improvements",
    description:
      "Review recommendations, update your resume and compare it against target jobs.",
  },
];

// ==========================================
// Sample preview data
// ==========================================

const previewScores = [
  {
    label: "Skills",
    value: 100,
  },
  {
    label: "Projects",
    value: 100,
  },
  {
    label: "Experience",
    value: 60,
  },
  {
    label: "Education",
    value: 100,
  },
];

const previewSkills = [
  "Python",
  "FastAPI",
  "PostgreSQL",
  "Git",
  "TypeScript",
  "REST APIs",
];

const previewMissingSkills = [
  "Docker",
  "AWS",
  "Redis",
  "CI/CD",
];

const platformBenefits = [
  {
    title: "Consistent scoring",
    description:
      "The same resume content receives the same score under the same scoring version.",
  },
  {
    title: "Practical feedback",
    description:
      "Get recommendations based on the information included in your resume.",
  },
  {
    title: "Job-specific comparisons",
    description:
      "Compare your skills against the requirements of a specific job description.",
  },
];

type PreviewTab = "overview" | "feedback" | "job-match";

// ==========================================
// Reusable styles
// ==========================================

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#115E59] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:bg-teal-50/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600";

// ==========================================
// Landing page
// ==========================================

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);

  const [activeTab, setActiveTab] =
    useState<PreviewTab>("overview");

  const previewTabs: {
    id: PreviewTab;
    label: string;
  }[] = [
    {
      id: "overview",
      label: "Overview",
    },
    {
      id: "feedback",
      label: "AI Feedback",
    },
    {
      id: "job-match",
      label: "Job Match",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FFFEFA] text-slate-900 selection:bg-teal-100 selection:text-teal-900">

      {/* ======================================
          Navigation
      ====================================== */}

      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-[#FFFEFA]/90 backdrop-blur-xl">
        <div className="app-container">

          <div className="flex h-20 items-center justify-between gap-6">

            {/* Logo */}

            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-sm">
                <FileCheck2 size={23} />
              </div>

              <span className="text-xl font-bold tracking-tight text-slate-950">
                Resume
                <span className="text-teal-700">
                  Analyzer
                </span>
              </span>
            </Link>

            {/* Desktop navigation */}

            <nav
              aria-label="Main navigation"
              className="hidden items-center gap-9 md:flex"
            >
              {navigation.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-sm font-medium text-slate-600 transition-colors hover:text-teal-700"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            {/* Desktop authentication */}

            <div className="hidden items-center gap-6 md:flex">
              <Link
                href="/login"
                className="text-sm font-semibold text-slate-700 transition-colors hover:text-teal-700"
              >
                Log in
              </Link>

              <Link
                href="/signup"
                className={primaryButton}
              >
                Get started
                <ArrowRight size={17} />
              </Link>
            </div>

            {/* Mobile menu button */}

            <button
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-teal-50 md:hidden"
            >
              {menuOpen ? (
                <X size={23} />
              ) : (
                <Menu size={23} />
              )}
            </button>
          </div>

          {/* Mobile navigation */}

          {menuOpen && (
            <nav
              id="mobile-navigation"
              aria-label="Mobile navigation"
              className="border-t border-slate-200 py-5 md:hidden"
            >
              <div className="flex flex-col gap-2">

                {navigation.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-teal-50 hover:text-teal-700"
                  >
                    {item.label}
                  </a>
                ))}

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className={secondaryButton}
                  >
                    Log in
                  </Link>

                  <Link
                    href="/signup"
                    onClick={() => setMenuOpen(false)}
                    className={primaryButton}
                  >
                    Get started
                  </Link>
                </div>

              </div>
            </nav>
          )}

        </div>
      </header>

      {/* ======================================
          Main content
      ====================================== */}

      <main>
        <div
          className="relative overflow-hidden"
          style={{
            backgroundColor: "#FFFEFA",
            backgroundImage: `
              radial-gradient(
                ellipse 32% 18% at 100% 7%,
                rgba(103, 232, 249, 0.12),
                transparent 100%
              ),
              radial-gradient(
                ellipse 30% 20% at 0% 22%,
                rgba(110, 231, 183, 0.10),
                transparent 100%
              ),
              radial-gradient(
                ellipse 28% 18% at 100% 54%,
                rgba(103, 232, 249, 0.08),
                transparent 100%
              ),
              radial-gradient(
                ellipse 32% 20% at 0% 82%,
                rgba(110, 231, 183, 0.09),
                transparent 100%
              )
            `,
          }}
        >

          {/* ======================================
              Hero section
          ====================================== */}

          <section className="relative">

            <div className="app-container relative">
              <div className="grid items-center gap-16 py-20 sm:py-24 lg:grid-cols-2 lg:gap-20 lg:py-32">

                {/* Hero content */}

                <div className="fade-in">

                  <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-200/70 bg-teal-50/80 px-4 py-2 text-sm font-medium text-teal-800">
                    <Sparkles size={16} />
                    AI-powered resume feedback
                  </div>

                  <h1 className="max-w-2xl text-5xl leading-[1.08] font-bold tracking-[-0.05em] text-balance text-slate-950 sm:text-6xl lg:text-6xl xl:text-7xl">
                    Know what your resume

                    <span className="mt-2 block bg-linear-to-r from-[#0F766E] to-[#0E7490] bg-clip-text text-transparent">
                      is missing.
                    </span>
                  </h1>

                  <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600 sm:text-xl">
                    Get a detailed resume score, discover
                    opportunities for improvement and see how
                    your skills match the jobs you want.
                  </p>

                  {/* Hero buttons */}

                  <div className="mt-9 flex flex-col gap-4 sm:flex-row">

                    <Link
                      href="/signup"
                      className={`${primaryButton} min-h-13 px-6 text-base`}
                    >
                      Analyze my resume
                      <ArrowRight size={19} />
                    </Link>

                    <a
                      href="#preview"
                      onClick={() => setActiveTab("feedback")}
                      className={`${secondaryButton} min-h-13 px-6 text-base`}
                    >
                      View sample analysis
                      <ArrowUpRight size={19} />
                    </a>

                  </div>

                  {/* Supported formats */}

                  <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-slate-500">

                    {[
                      "Free to use",
                      "PDF and DOCX",
                      "Up to 5 MB",
                    ].map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-2"
                      >
                        <Check
                          size={16}
                          strokeWidth={2.5}
                          className="text-teal-600"
                        />

                        {item}
                      </span>
                    ))}

                  </div>
                </div>

                {/* ======================================
                    Interactive resume preview
                ====================================== */}

                <div
                  id="preview"
                  className="fade-in relative min-w-0 scroll-mt-28"
                >

                  {/* Subtle background decoration */}

                  <div
                    aria-hidden="true"
                    className="absolute inset-2 rotate-3 rounded-3xl bg-linear-to-br from-cyan-100/70 to-emerald-100/60"
                  />

                  <div
                    className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white"
                    style={{
                      boxShadow:
                        "0 24px 70px rgba(15, 23, 42, 0.07), 0 8px 30px rgba(13, 148, 136, 0.04)",
                    }}
                  >

                    {/* Preview header */}

                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5 sm:p-7">

                      <div className="flex min-w-0 items-center gap-3">

                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                          <FileText size={23} />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            Resume.pdf
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            Sample analysis
                          </p>
                        </div>

                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 size={14} />
                        Analyzed
                      </span>

                    </div>

                    <div className="p-5 sm:p-7">

                      {/* Preview tabs */}

                      <div
                        role="group"
                        aria-label="Sample analysis views"
                        className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/90 p-1"
                      >

                        {previewTabs.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            aria-pressed={activeTab === tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`rounded-lg px-2 py-3 text-xs font-medium transition-all duration-200 sm:text-sm ${
                              activeTab === tab.id
                                ? "bg-white text-teal-800 shadow-sm"
                                : "text-slate-500 hover:text-teal-700"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}

                      </div>

                      {/* ======================================
                          Overview tab
                      ====================================== */}

                      {activeTab === "overview" && (
                        <div className="fade-in">

                          <div className="mt-8 flex flex-col items-center gap-5 sm:flex-row">

                            {/* Circular score */}

                            <div
                              role="img"
                              aria-label="Resume score 85 out of 100"
                              className="flex h-32 w-32 shrink-0 items-center justify-center rounded-full"
                              style={{
                                background:
                                  "conic-gradient(#0D9488 0% 85%, #E2F5F1 85% 100%)",
                              }}
                            >
                              <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">

                                <span className="text-4xl font-bold tracking-tight text-slate-950">
                                  85
                                </span>

                                <span className="mt-1 text-xs text-slate-500">
                                  out of 100
                                </span>

                              </div>
                            </div>

                            <div className="text-center sm:text-left">

                              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                                Resume score
                              </h2>

                              <p className="mt-2 text-sm leading-6 text-slate-500">
                                Strong technical skills with
                                room to highlight measurable
                                achievements.
                              </p>

                            </div>
                          </div>

                          {/* Score progress bars */}

                          <div className="mt-8 space-y-5">

                            {previewScores.map((score) => (
                              <div key={score.label}>

                                <div className="mb-2 flex items-center justify-between gap-4">

                                  <span className="text-sm font-medium text-slate-600">
                                    {score.label}
                                  </span>

                                  <span className="text-sm font-semibold text-slate-900">
                                    {score.value}%
                                  </span>

                                </div>

                                <div
                                  role="progressbar"
                                  aria-label={score.label}
                                  aria-valuenow={score.value}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  className="h-2 overflow-hidden rounded-full bg-slate-100"
                                >
                                  <div
                                    className="h-full rounded-full bg-linear-to-r from-teal-600 to-cyan-600 transition-all duration-700"
                                    style={{
                                      width: `${score.value}%`,
                                    }}
                                  />
                                </div>

                              </div>
                            ))}

                          </div>
                        </div>
                      )}

                      {/* ======================================
                          AI feedback tab
                      ====================================== */}

                      {activeTab === "feedback" && (
                        <div className="fade-in mt-7 space-y-4">

                          {/* Strengths */}

                          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-5">

                            <div className="flex items-center gap-2 font-semibold text-emerald-800">
                              <CheckCircle2 size={18} />
                              Strengths
                            </div>

                            <p className="mt-2 text-sm leading-6 text-emerald-800">
                              Your projects demonstrate practical
                              experience with Python, FastAPI and
                              database integration.
                            </p>

                          </div>

                          {/* Areas to improve */}

                          <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-5">

                            <div className="flex items-center gap-2 font-semibold text-amber-800">
                              <CircleAlert size={18} />
                              Areas to improve
                            </div>

                            <p className="mt-2 text-sm leading-6 text-amber-800">
                              Your project descriptions explain
                              what you built but provide limited
                              evidence of measurable outcomes.
                            </p>

                          </div>

                          {/* Recommendations */}

                          <div className="rounded-xl border border-cyan-100 bg-cyan-50/70 p-5">

                            <div className="flex items-center gap-2 font-semibold text-cyan-800">
                              <Sparkles size={18} />
                              AI recommendation
                            </div>

                            <p className="mt-2 text-sm leading-6 text-cyan-800">
                              Include verified improvements in
                              response time, processing speed or
                              user experience where applicable.
                            </p>

                          </div>

                        </div>
                      )}

                      {/* ======================================
                          Job match tab
                      ====================================== */}

                      {activeTab === "job-match" && (
                        <div className="fade-in mt-7">

                          <div className="flex items-center gap-3">

                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                              <BriefcaseBusiness size={22} />
                            </div>

                            <div>
                              <h3 className="text-sm font-semibold text-slate-900">
                                Backend Developer Intern
                              </h3>

                              <p className="mt-1 text-xs text-slate-500">
                                Sample job description
                              </p>
                            </div>

                          </div>

                          {/* Match score */}

                          <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-5">

                            <div className="flex items-center justify-between gap-4">

                              <div>
                                <p className="text-sm font-medium text-slate-700">
                                  Skill coverage
                                </p>

                                <p className="mt-1 text-xs text-slate-500">
                                  6 of 10 recognized skills
                                </p>
                              </div>

                              <span className="text-3xl font-bold text-amber-700">
                                60%
                              </span>

                            </div>

                            <div
                              role="progressbar"
                              aria-label="Job match score"
                              aria-valuenow={60}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200"
                            >
                              <div className="h-full w-3/5 rounded-full bg-amber-500" />
                            </div>

                          </div>

                          {/* Matching skills */}

                          <div className="mt-6">

                            <h4 className="text-sm font-semibold text-slate-800">
                              Matching skills
                            </h4>

                            <div className="mt-3 flex flex-wrap gap-2">

                              {previewSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="inline-flex items-center rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700"
                                >
                                  {skill}
                                </span>
                              ))}

                            </div>
                          </div>

                          {/* Missing skills */}

                          <div className="mt-6">

                            <h4 className="text-sm font-semibold text-slate-800">
                              Missing skills
                            </h4>

                            <div className="mt-3 flex flex-wrap gap-2">

                              {previewMissingSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="inline-flex items-center rounded-full border border-rose-100 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700"
                                >
                                  {skill}
                                </span>
                              ))}

                            </div>
                          </div>

                        </div>
                      )}

                    </div>
                  </div>
                </div>

              </div>
            </div>
          </section>

          {/* ======================================
              Features section
          ====================================== */}

          <section
            id="features"
            className="scroll-mt-20 border-y border-slate-200/60 py-20 sm:py-28"
          >
            <div className="app-container">

              <div className="mx-auto max-w-3xl text-center">

                <p className="text-sm font-semibold tracking-[0.18em] text-teal-700 uppercase">
                  Features
                </p>

                <h2 className="mt-4 text-3xl font-bold tracking-tight text-balance text-slate-950 sm:text-4xl lg:text-5xl">
                  A clearer picture of your resume.
                </h2>

                <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                  Understand what works, what needs attention
                  and how your experience aligns with a
                  specific job description.
                </p>

              </div>

              {/* Feature cards */}

              <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">

                {features.map((feature) => {
                  const Icon = feature.icon;

                  return (
                    <article
                      key={feature.title}
                      className="group rounded-2xl border border-slate-200/90 bg-white p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg hover:shadow-teal-900/5 sm:p-8"
                    >

                      <div
                        className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-105 ${feature.style}`}
                      >
                        <Icon size={26} strokeWidth={1.8} />
                      </div>

                      <h3 className="mt-6 text-xl font-semibold tracking-tight text-slate-900">
                        {feature.title}
                      </h3>

                      <p className="mt-3 text-base leading-7 text-slate-600">
                        {feature.description}
                      </p>

                    </article>
                  );
                })}

              </div>
            </div>
          </section>

          {/* ======================================
              How it works
          ====================================== */}

          <section
            id="how-it-works"
            className="scroll-mt-20 py-20 sm:py-28"
          >
            <div className="app-container">

              <div className="mx-auto max-w-3xl text-center">

                <p className="text-sm font-semibold tracking-[0.18em] text-teal-700 uppercase">
                  How it works
                </p>

                <h2 className="mt-4 text-3xl font-bold tracking-tight text-balance text-slate-950 sm:text-4xl lg:text-5xl">
                  Three steps to a stronger resume.
                </h2>

              </div>

              {/* Steps */}

              <div className="mt-16 grid gap-14 md:grid-cols-3 md:gap-8">

                {steps.map((step, index) => {
                  const Icon = step.icon;

                  return (
                    <div
                      key={step.number}
                      className="relative text-center"
                    >

                      {/* Connecting line */}

                      {index < steps.length - 1 && (
                        <div
                          aria-hidden="true"
                          className="absolute top-10 left-[calc(50%+52px)] hidden w-[calc(100%-72px)] border-t-2 border-dashed border-teal-200 md:block"
                        />
                      )}

                      {/* Step icon */}

                      <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-teal-100 bg-teal-50 text-teal-700">

                        <Icon size={34} strokeWidth={1.7} />

                        <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-4 border-[#FFFEFA] bg-teal-700 text-xs font-semibold text-white">
                          {index + 1}
                        </span>

                      </div>

                      <h3 className="mt-7 text-xl font-semibold tracking-tight text-slate-900">
                        {step.title}
                      </h3>

                      <p className="mx-auto mt-3 max-w-xs text-base leading-7 text-slate-600">
                        {step.description}
                      </p>

                    </div>
                  );
                })}

              </div>
            </div>
          </section>

          {/* ======================================
              About section
          ====================================== */}

          <section
            id="about"
            className="scroll-mt-20 border-y border-slate-200/60 bg-white/30 py-20 sm:py-28"
          >
            <div className="app-container">

              <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">

                {/* About content */}

                <div>

                  <p className="text-sm font-semibold tracking-[0.18em] text-teal-700 uppercase">
                    About the platform
                  </p>

                  <h2 className="mt-4 text-3xl leading-tight font-bold tracking-tight text-balance text-slate-950 sm:text-4xl">
                    Understand the score behind your resume.
                  </h2>

                  <p className="mt-6 text-base leading-8 text-slate-600 sm:text-lg">
                    AI Resume Analyzer combines rule-based
                    scoring with AI-generated feedback to help
                    students, graduates and professionals
                    improve their resumes.
                  </p>

                  <p className="mt-4 text-base leading-8 text-slate-600">
                    Your score reflects the criteria evaluated
                    by our scoring engine. Actual hiring systems
                    may use different criteria, and a high score
                    does not guarantee selection.
                  </p>

                </div>

                {/* Platform benefits */}

                <div className="space-y-4">

                  {platformBenefits.map((benefit) => (
                    <div
                      key={benefit.title}
                      className="flex items-start gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition-all duration-200 hover:border-teal-200 hover:shadow-md"
                    >

                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                        <CheckCircle2 size={20} />
                      </div>

                      <div>

                        <h3 className="font-semibold text-slate-900">
                          {benefit.title}
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-slate-600">
                          {benefit.description}
                        </p>

                      </div>
                    </div>
                  ))}

                </div>
              </div>
            </div>
          </section>

          {/* ======================================
              Call to action
          ====================================== */}

          <section className="py-16 sm:py-24">

            <div className="app-container">

              <div
                className="relative overflow-hidden rounded-3xl border border-teal-100 px-6 py-16 text-center sm:px-12 sm:py-20"
                style={{
                  background:
                    "linear-gradient(120deg, #ECFEFF 0%, #FAFFFD 50%, #ECFDF5 100%)",
                  boxShadow:
                    "0 12px 45px rgba(15, 118, 110, 0.05)",
                }}
              >

                {/* Decorative glow */}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-100/40 blur-3xl"
                />

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-100/40 blur-3xl"
                />

                <div className="relative mx-auto max-w-2xl">

                  <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-100 bg-white text-teal-700 shadow-sm">
                    <Sparkles size={26} />
                  </div>

                  <h2 className="text-3xl font-bold tracking-tight text-balance text-slate-950 sm:text-4xl lg:text-5xl">
                    Ready to improve your resume?
                  </h2>

                  <p className="mt-5 text-base leading-7 text-slate-600 sm:text-lg">
                    Create your free account and get your
                    first resume analysis.
                  </p>

                  <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">

                    <Link
                      href="/signup"
                      className={`${primaryButton} min-h-13 w-full px-7 text-base sm:w-auto`}
                    >
                      Get started for free
                      <ArrowRight size={18} />
                    </Link>

                    <Link
                      href="/login"
                      className="inline-flex min-h-12 items-center justify-center gap-1 px-5 py-3 text-base font-semibold text-teal-800 transition-colors hover:text-teal-950 hover:underline"
                    >
                      Log in
                      <ChevronRight size={18} />
                    </Link>

                  </div>
                </div>
              </div>
            </div>
          </section>

        </div>
      </main>

      {/* ======================================
          Footer
      ====================================== */}

      <footer className="border-t border-slate-200/80 bg-[#FFFEFA]">

        <div className="app-container">

          <div className="flex flex-col gap-8 py-12 md:flex-row md:items-center md:justify-between">

            {/* Footer branding */}

            <div>

              <Link
                href="/"
                className="inline-flex items-center gap-3"
              >

                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                  <FileCheck2 size={21} />
                </div>

                <span className="text-xl font-bold tracking-tight text-slate-950">
                  Resume
                  <span className="text-teal-700">
                    Analyzer
                  </span>
                </span>

              </Link>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                AI-powered resume feedback and job matching.
              </p>

            </div>

            {/* Footer navigation */}

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-7 gap-y-4 text-sm font-medium text-slate-600"
            >

              {navigation.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="transition-colors hover:text-teal-700"
                >
                  {item.label}
                </a>
              ))}

              <Link
                href="/login"
                className="transition-colors hover:text-teal-700"
              >
                Log in
              </Link>

              <Link
                href="/signup"
                className="transition-colors hover:text-teal-700"
              >
                Sign up
              </Link>

            </nav>
          </div>

          {/* Copyright */}

          <div className="border-t border-slate-200/80 py-6">

            <p className="text-sm text-slate-500">
              © {new Date().getFullYear()} AI Resume Analyzer.
              All rights reserved.
            </p>

          </div>
        </div>
      </footer>

    </div>
  );
}