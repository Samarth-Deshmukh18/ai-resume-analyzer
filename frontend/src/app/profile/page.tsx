"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import DeleteAccount from "./DeleteAccount";

// ==========================================
// API configuration
// ==========================================

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000/api/v1";

const REQUEST_TIMEOUT = 30000;

// ==========================================
// Type definitions
// ==========================================

interface UserProfile {
  id: number;
  full_name: string | null;
  email: string;
  created_at: string | null;
  total_resumes: number;
  total_analyses: number;
  total_job_matches: number;
}

// ==========================================
// Reusable styles
// ==========================================

const inputStyle =
  "w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:cursor-not-allowed disabled:opacity-50";

const readOnlyInputStyle =
  "w-full rounded-lg border border-zinc-200 bg-zinc-100 px-4 py-3 text-sm text-zinc-600 outline-none";

const primaryButtonStyle =
  "rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400";

const secondaryButtonStyle =
  "rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50";

const sectionStyle =
  "rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8";

const errorStyle =
  "rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700";

const successStyle =
  "rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700";

// ==========================================
// API error handling
// ==========================================

async function getErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  if (response.status === 429) {
    return "Too many requests. Please wait a minute and try again.";
  }

  if (response.status >= 500) {
    return fallback;
  }

  try {
    const data = await response.json();

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (Array.isArray(data?.detail)) {
      const message = data.detail[0]?.msg;

      if (typeof message === "string") {
        return message.replace(/^Value error, /, "");
      }
    }

    return fallback;
  } catch {
    return fallback;
  }
}

// ==========================================
// Network error handling
// ==========================================

function getRequestError(
  error: unknown,
  fallback: string
): string {
  if (
    error instanceof Error &&
    (
      error.name === "AbortError" ||
      error.name === "TimeoutError"
    )
  ) {
    return "The request timed out. Please try again.";
  }

  if (error instanceof TypeError) {
    return "Unable to connect to the server. Please check your connection.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
}

// ==========================================
// Profile data validation
// ==========================================

function isValidProfile(
  data: unknown
): data is UserProfile {
  if (
    typeof data !== "object" ||
    data === null
  ) {
    return false;
  }

  const profile = data as Record<string, unknown>;

  return (
    typeof profile.id === "number" &&
    Number.isInteger(profile.id) &&
    profile.id > 0 &&

    typeof profile.email === "string" &&

    (
      profile.full_name === null ||
      typeof profile.full_name === "string"
    ) &&

    (
      profile.created_at === null ||
      typeof profile.created_at === "string"
    ) &&

    typeof profile.total_resumes === "number" &&
    Number.isInteger(profile.total_resumes) &&
    profile.total_resumes >= 0 &&

    typeof profile.total_analyses === "number" &&
    Number.isInteger(profile.total_analyses) &&
    profile.total_analyses >= 0 &&

    typeof profile.total_job_matches === "number" &&
    Number.isInteger(profile.total_job_matches) &&
    profile.total_job_matches >= 0
  );
}

// ==========================================
// Generate avatar initials
// ==========================================

function getInitials(
  fullName: string | null,
  email: string
): string {
  if (!fullName?.trim()) {
    return email.charAt(0).toUpperCase();
  }

  const words = fullName.trim().split(/\s+/);

  if (words.length === 1) {
    return words[0].charAt(0).toUpperCase();
  }

  return (
    words[0].charAt(0) +
    words[words.length - 1].charAt(0)
  ).toUpperCase();
}

// ==========================================
// Account creation date formatting
// ==========================================

function formatDate(date: string | null): string {
  if (!date) {
    return "Not available";
  }

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// ==========================================
// Normalize full name
// ==========================================

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

// ==========================================
// Profile page
// ==========================================

export default function ProfilePage() {
  const router = useRouter();

  // Prevent duplicate requests

  const profileRequest = useRef(false);
  const passwordRequest = useRef(false);

  // Profile information

  const [profile, setProfile] =
    useState<UserProfile | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);

  // Profile editing

  const [fullName, setFullName] =
    useState("");

  const [savingProfile, setSavingProfile] =
    useState(false);

  const [profileError, setProfileError] =
    useState("");

  const [profileSuccess, setProfileSuccess] =
    useState("");

  // Password management

  const [currentPassword, setCurrentPassword] =
    useState("");

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPasswords, setShowPasswords] =
    useState(false);

  const [changingPassword, setChangingPassword] =
    useState(false);

  const [passwordError, setPasswordError] =
    useState("");

  // ========================================
  // Retrieve authenticated user profile
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    let active = true;
    let timedOut = false;

    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT);

    async function fetchProfile() {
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

      setLoading(true);
      setLoadError("");

      try {
        const response = await fetch(
          `${API_URL}/users/me`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (!active) {
          return;
        }

        // Invalid, expired or revoked session

        if (response.status === 401) {
          localStorage.removeItem("token");
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(
            await getErrorMessage(
              response,
              "Unable to retrieve your profile."
            )
          );
        }

        const data: unknown = await response.json();

        if (!isValidProfile(data)) {
          throw new Error(
            "The server returned invalid profile data."
          );
        }

        if (active) {
          setProfile(data);
          setFullName(data.full_name || "");
        }
      } catch (error) {
        if (!active) {
          return;
        }

        if (timedOut) {
          setLoadError(
            "The server took too long to respond. Please try again."
          );

          return;
        }

        setLoadError(
          getRequestError(
            error,
            "Unable to load your profile."
          )
        );
      } finally {
        window.clearTimeout(timeout);

        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchProfile();

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [router, refreshKey]);

  // ========================================
  // Detect logout from another browser tab
  // ========================================

  useEffect(() => {
    const handleStorageChange = (
      event: StorageEvent
    ) => {
      if (
        (event.key === "token" && !event.newValue) ||
        event.key === null
      ) {
        router.replace("/login");
        return;
      }

      if (
        event.key === "token" &&
        event.newValue !== event.oldValue
      ) {
        window.location.reload();
      }
    };

    window.addEventListener(
      "storage",
      handleStorageChange
    );

    return () => {
      window.removeEventListener(
        "storage",
        handleStorageChange
      );
    };
  }, [router]);

  // ========================================
  // Logout
  // ========================================

  const handleLogout = () => {
    localStorage.removeItem("token");

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowPasswords(false);

    router.replace("/login");
  };

  // ========================================
  // Update personal information
  // ========================================

  const handleProfileUpdate = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (
      profileRequest.current ||
      passwordRequest.current ||
      !profile
    ) {
      return;
    }

    setProfileError("");
    setProfileSuccess("");

    const cleanedName = normalizeName(fullName);

    if (!cleanedName) {
      setProfileError(
        "Please enter your full name."
      );

      return;
    }

    if (Array.from(cleanedName).length > 100) {
      setProfileError(
        "Full name must not exceed 100 characters."
      );

      return;
    }

    if (cleanedName === profile.full_name) {
      setProfileError(
        "Your profile is already up to date."
      );

      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      handleLogout();
      return;
    }

    profileRequest.current = true;

    setSavingProfile(true);

    const controller = new AbortController();

    const timeout = window.setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT);

    try {
      const response = await fetch(
        `${API_URL}/users/me`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            full_name: cleanedName,
          }),
          signal: controller.signal,
        }
      );

      if (response.status === 401) {
        handleLogout();
        return;
      }

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            "Unable to update your profile."
          )
        );
      }

      const data = await response.json();

      if (
        typeof data?.full_name !== "string" ||
        !data.full_name.trim()
      ) {
        throw new Error(
          "Invalid profile update response."
        );
      }

      setProfile((previous) =>
        previous
          ? {
              ...previous,
              full_name: data.full_name,
            }
          : previous
      );

      setFullName(data.full_name);

      setProfileSuccess(
        "Profile updated successfully."
      );
    } catch (error) {
      setProfileError(
        getRequestError(
          error,
          "Unable to update your profile."
        )
      );
    } finally {
      window.clearTimeout(timeout);

      profileRequest.current = false;

      setSavingProfile(false);
    }
  };

  // ========================================
  // Reset profile form
  // ========================================

  const handleResetProfile = () => {
    setFullName(profile?.full_name || "");

    setProfileError("");
    setProfileSuccess("");
  };

  // ========================================
  // Clear password fields
  // ========================================

  const clearPasswordFields = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");

    setShowPasswords(false);
    setPasswordError("");
  };

  // ========================================
  // Change account password
  // ========================================

  const handlePasswordChange = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (
      passwordRequest.current ||
      profileRequest.current
    ) {
      return;
    }

    setPasswordError("");

    // Validate current password

    if (!currentPassword) {
      setPasswordError(
        "Please enter your current password."
      );

      return;
    }

    if (
      new TextEncoder().encode(currentPassword)
        .length > 72
    ) {
      setPasswordError(
        "Current password exceeds the permitted length."
      );

      return;
    }

    // Validate new password

    if (!newPassword.trim()) {
      setPasswordError(
        "Please enter a valid new password."
      );

      return;
    }

    if (Array.from(newPassword).length < 8) {
      setPasswordError(
        "New password must contain at least 8 characters."
      );

      return;
    }

    if (
      new TextEncoder().encode(newPassword)
        .length > 72
    ) {
      setPasswordError(
        "New password must not exceed 72 bytes."
      );

      return;
    }

    // Prevent password reuse

    if (currentPassword === newPassword) {
      setPasswordError(
        "New password must be different from your current password."
      );

      return;
    }

    // Confirm password

    if (newPassword !== confirmPassword) {
      setPasswordError(
        "New passwords do not match."
      );

      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      handleLogout();
      return;
    }

    passwordRequest.current = true;

    setChangingPassword(true);

    const controller = new AbortController();

    const timeout = window.setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT);

    try {
      const response = await fetch(
        `${API_URL}/users/change-password`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
          }),
          signal: controller.signal,
        }
      );

      // Session expired

      if (response.status === 401) {
        handleLogout();
        return;
      }

      // Rate limit exceeded

      if (response.status === 429) {
        throw new Error(
          "Too many password change attempts. Please wait a minute."
        );
      }

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            "Unable to change your password."
          )
        );
      }

      // Password changed successfully.
      // Previously issued tokens are invalid.

      clearPasswordFields();

      handleLogout();
    } catch (error) {
      if (
        error instanceof TypeError ||
        (
          error instanceof Error &&
          error.name === "AbortError"
        )
      ) {
        clearPasswordFields();

        setPasswordError(
          "Unable to confirm the password change. Try logging in with your new password before retrying."
        );

        return;
      }

      setPasswordError(
        getRequestError(
          error,
          "Unable to change your password."
        )
      );
    } finally {
      window.clearTimeout(timeout);

      passwordRequest.current = false;

      setChangingPassword(false);
    }
  };

  // ========================================
  // Loading screen
  // ========================================

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-100">

        <div
          role="status"
          className="flex flex-col items-center gap-4"
        >

          <div
            aria-hidden="true"
            className="h-8 w-8 animate-spin rounded-full border-4 border-zinc-200 border-t-zinc-800"
          />

          <p className="text-sm text-zinc-600">
            Loading your profile...
          </p>

        </div>

      </main>
    );
  }

  // ========================================
  // Error screen
  // ========================================

  if (loadError || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-5">

        <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-8 text-center shadow-sm">

          <h1 className="text-xl font-semibold text-zinc-900">
            Unable to load profile
          </h1>

          <p
            role="alert"
            className="mt-3 text-sm text-red-600"
          >
            {loadError || "Profile information unavailable."}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">

            <button
              type="button"
              onClick={() => {
                setLoading(true);

                setRefreshKey(
                  (previous) => previous + 1
                );
              }}
              className={primaryButtonStyle}
            >
              Try Again
            </button>

            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className={secondaryButtonStyle}
            >
              Dashboard
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-red-200 px-5 py-3 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              Logout
            </button>

          </div>
        </div>
      </main>
    );
  }

  // ========================================
  // Account statistics
  // ========================================

  const statistics = [
    {
      label: "Uploaded Resumes",
      value: profile.total_resumes,
      path: "/resumes",
      color: "text-zinc-900",
    },
    {
      label: "Resume Analyses",
      value: profile.total_analyses,
      path: "/history",
      color: "text-green-700",
    },
    {
      label: "Job Matches",
      value: profile.total_job_matches,
      path: "/job-match-history",
      color: "text-blue-700",
    },
  ];

  const busy = savingProfile || changingPassword;

  const nameChanged =
    normalizeName(fullName) !==
    (profile.full_name || "");

  // ========================================
  // Profile page layout
  // ========================================

  return (
    <main className="min-h-screen bg-zinc-100 px-5 py-8 text-zinc-900">

      <div className="mx-auto max-w-5xl">

        {/* ==================================
            Header
        ================================== */}

        <header className="mb-8 flex flex-wrap items-center justify-between gap-5">

          <div>

            <h1 className="text-3xl font-bold tracking-tight">
              Profile and Settings
            </h1>

            <p className="mt-2 text-sm text-zinc-600">
              Manage your personal information and
              account security.
            </p>

          </div>

          <div className="flex flex-wrap gap-3">

            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              disabled={busy}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:opacity-50"
            >
              Dashboard
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={busy}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
            >
              Logout
            </button>

          </div>

        </header>

        {/* ==================================
            Profile overview
        ================================== */}

        <section className={`${sectionStyle} mb-6`}>

          <div className="flex flex-wrap items-center gap-5">

            {/* Avatar */}

            <div
              aria-hidden="true"
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-2xl font-bold text-white"
            >
              {getInitials(
                profile.full_name,
                profile.email
              )}
            </div>

            {/* Account information */}

            <div className="min-w-0 flex-1">

              <h2 className="break-words text-2xl font-bold">
                {profile.full_name || "Welcome"}
              </h2>

              <p className="mt-1 break-all text-sm text-zinc-600">
                {profile.email}
              </p>

              {profile.created_at && (
                <p className="mt-2 text-xs text-zinc-500">
                  Member since{" "}
                  {formatDate(profile.created_at)}
                </p>
              )}

            </div>

          </div>

          {/* Incomplete profile reminder */}

          {!profile.full_name && (
            <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

              Complete your profile by adding your full
              name below.

            </div>
          )}

        </section>

        {/* ==================================
            Account statistics
        ================================== */}

        <div className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-3">

          {statistics.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => router.push(item.path)}
              disabled={busy}
              className="rounded-xl border border-zinc-200 bg-white p-6 text-left shadow-sm transition hover:border-zinc-400 hover:shadow-md disabled:opacity-50"
            >

              <span className="block text-sm text-zinc-600">
                {item.label}
              </span>

              <span
                className={`mt-2 block text-3xl font-bold ${item.color}`}
              >
                {item.value}
              </span>

              <span className="mt-3 block text-xs font-medium text-zinc-500">
                View details →
              </span>

            </button>
          ))}

        </div>

        {/* ==================================
            Personal information
        ================================== */}

        <section className={`${sectionStyle} mb-6`}>

          <h2 className="text-xl font-semibold">
            Personal Information
          </h2>

          <p className="mt-2 text-sm text-zinc-600">
            Update your display name and review your
            account details.
          </p>

          <form
            onSubmit={handleProfileUpdate}
            className="mt-6 space-y-5"
          >

            {/* Full name */}

            <div>

              <label
                htmlFor="fullName"
                className="mb-2 block text-sm font-medium"
              >
                Full name
              </label>

              <input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Enter your full name"
                value={fullName}
                required
                maxLength={100}
                disabled={busy}
                onChange={(event) => {
                  setFullName(event.target.value);

                  setProfileError("");
                  setProfileSuccess("");
                }}
                className={inputStyle}
              />

            </div>

            {/* Registered email */}

            <div>

              <label
                htmlFor="profileEmail"
                className="mb-2 block text-sm font-medium"
              >
                Email address
              </label>

              <input
                id="profileEmail"
                type="email"
                value={profile.email}
                readOnly
                className={readOnlyInputStyle}
              />

              <p className="mt-2 text-xs text-zinc-500">
                Your registered email address cannot be
                changed here.
              </p>

            </div>

            {/* Account creation date */}

            <div>

              <label
                htmlFor="createdAt"
                className="mb-2 block text-sm font-medium"
              >
                Account created
              </label>

              <input
                id="createdAt"
                type="text"
                value={formatDate(profile.created_at)}
                readOnly
                className={readOnlyInputStyle}
              />

            </div>

            {/* Profile error */}

            {profileError && (
              <div
                role="alert"
                className={errorStyle}
              >
                {profileError}
              </div>
            )}

            {/* Profile success */}

            {profileSuccess && (
              <div
                role="status"
                className={successStyle}
              >
                {profileSuccess}
              </div>
            )}

            {/* Profile action buttons */}

            <div className="flex flex-wrap gap-3">

              <button
                type="submit"
                disabled={
                  busy ||
                  !fullName.trim() ||
                  !nameChanged
                }
                className={primaryButtonStyle}
              >
                {savingProfile
                  ? "Saving..."
                  : "Save Changes"}
              </button>

              <button
                type="button"
                onClick={handleResetProfile}
                disabled={busy}
                className={secondaryButtonStyle}
              >
                Cancel
              </button>

            </div>
          </form>
        </section>

        {/* ==================================
            Account security
        ================================== */}

        <section className={sectionStyle}>

          <h2 className="text-xl font-semibold">
            Change Password
          </h2>

          <p className="mt-2 text-sm text-zinc-600">
            Enter your current password to update your
            account password.
          </p>

          <p className="mt-2 text-xs leading-5 text-zinc-500">
            Changing your password will sign you out of
            all active sessions. You will need to log in
            again using your new password.
          </p>

          <form
            onSubmit={handlePasswordChange}
            className="mt-6 space-y-5"
          >

            {/* Current password */}

            <div>

              <label
                htmlFor="currentPassword"
                className="mb-2 block text-sm font-medium"
              >
                Current password
              </label>

              <input
                id="currentPassword"
                name="currentPassword"
                type={showPasswords ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your current password"
                value={currentPassword}
                required
                disabled={busy}
                onChange={(event) => {
                  setCurrentPassword(
                    event.target.value
                  );

                  setPasswordError("");
                }}
                className={inputStyle}
              />

            </div>

            {/* New password */}

            <div>

              <label
                htmlFor="newPassword"
                className="mb-2 block text-sm font-medium"
              >
                New password
              </label>

              <input
                id="newPassword"
                name="newPassword"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Enter your new password"
                value={newPassword}
                required
                disabled={busy}
                aria-describedby="passwordHelp"
                onChange={(event) => {
                  setNewPassword(event.target.value);

                  setPasswordError("");
                }}
                className={inputStyle}
              />

              <p
                id="passwordHelp"
                className="mt-2 text-xs text-zinc-500"
              >
                Use at least 8 characters.
              </p>

            </div>

            {/* Confirm new password */}

            <div>

              <label
                htmlFor="confirmPassword"
                className="mb-2 block text-sm font-medium"
              >
                Confirm new password
              </label>

              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Enter your new password again"
                value={confirmPassword}
                required
                disabled={busy}
                onChange={(event) => {
                  setConfirmPassword(
                    event.target.value
                  );

                  setPasswordError("");
                }}
                className={inputStyle}
              />

            </div>

            {/* Password visibility toggle */}

            <div className="flex items-center gap-2">

              <input
                id="showPasswords"
                type="checkbox"
                checked={showPasswords}
                disabled={busy}
                onChange={(event) =>
                  setShowPasswords(
                    event.target.checked
                  )
                }
                className="h-4 w-4 cursor-pointer accent-zinc-900"
              />

              <label
                htmlFor="showPasswords"
                className="cursor-pointer text-sm text-zinc-600"
              >
                Show passwords
              </label>

            </div>

            {/* Password error */}

            {passwordError && (
              <div
                role="alert"
                className={errorStyle}
              >
                {passwordError}
              </div>
            )}

            {/* Password action buttons */}

            <div className="flex flex-wrap gap-3">

              <button
                type="submit"
                disabled={
                  busy ||
                  !currentPassword ||
                  !newPassword ||
                  !confirmPassword
                }
                className={primaryButtonStyle}
              >
                {changingPassword
                  ? "Updating Password..."
                  : "Update Password"}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={clearPasswordFields}
                className={secondaryButtonStyle}
              >
                Clear
              </button>

            </div>
          </form>
        </section>

        {/* ==================================
            Account deletion
        ================================== */}

        <fieldset
          disabled={busy}
          className="min-w-0 border-0 p-0"
        >
          <DeleteAccount />
        </fieldset>

      </div>
    </main>
  );
}