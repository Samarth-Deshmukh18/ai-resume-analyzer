"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000/api/v1";

// ----------------------------------------
// TypeScript interfaces
// ----------------------------------------

interface UserProfile {
  id: number;
  full_name: string | null;
  email: string;
  created_at: string | null;
  total_resumes: number;
  total_analyses: number;
  total_job_matches: number;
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
      return data.detail[0]?.msg || fallback;
    }

    return fallback;
  } catch {
    return fallback;
  }
}

// ----------------------------------------
// Generate user initials
// ----------------------------------------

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

// ----------------------------------------
// Format account creation date
// ----------------------------------------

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

// ----------------------------------------
// Profile page
// ----------------------------------------

export default function ProfilePage() {
  const router = useRouter();

  const profileRequest = useRef(false);
  const passwordRequest = useRef(false);

  const [profile, setProfile] =
    useState<UserProfile | null>(null);

  const [loading, setLoading] = useState(true);

  const [loadError, setLoadError] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  // Profile states

  const [fullName, setFullName] = useState("");

  const [savingProfile, setSavingProfile] =
    useState(false);

  const [profileError, setProfileError] =
    useState("");

  const [profileSuccess, setProfileSuccess] =
    useState("");

  // Password states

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

  const [passwordSuccess, setPasswordSuccess] =
    useState("");

  // ----------------------------------------
  // Retrieve authenticated user profile
  // ----------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    async function fetchProfile() {
      const token = localStorage.getItem("token");

      if (!token) {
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
              "Unable to retrieve your profile."
            )
          );
        }

        const data = await response.json();

        if (
          !data ||
          !Number.isInteger(data.id) ||
          typeof data.email !== "string" ||
          (
            data.full_name !== null &&
            typeof data.full_name !== "string"
          ) ||
          (
            data.created_at !== null &&
            typeof data.created_at !== "string"
          ) ||
          !Number.isInteger(data.total_resumes) ||
          !Number.isInteger(data.total_analyses) ||
          !Number.isInteger(data.total_job_matches)
        ) {
          throw new Error(
            "The server returned invalid profile data."
          );
        }

        if (!controller.signal.aborted) {
          setProfile(data);
          setFullName(data.full_name || "");
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setLoadError(
          err instanceof TypeError
            ? "Unable to connect to the server."
            : err instanceof Error
              ? err.message
              : "Unable to load your profile."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchProfile();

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
  // Update profile information
  // ----------------------------------------

  const handleProfileUpdate = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (profileRequest.current || !profile) {
      return;
    }

    setProfileError("");
    setProfileSuccess("");

    const cleanedName = fullName
      .trim()
      .replace(/\s+/g, " ");

    // Validate full name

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
    } catch (err) {
      setProfileError(
        err instanceof TypeError
          ? "Unable to connect to the server."
          : err instanceof Error
            ? err.message
            : "Unable to update your profile."
      );
    } finally {
      profileRequest.current = false;
      setSavingProfile(false);
    }
  };

  // ----------------------------------------
  // Reset profile changes
  // ----------------------------------------

  const handleResetProfile = () => {
    setFullName(profile?.full_name || "");
    setProfileError("");
    setProfileSuccess("");
  };

  // ----------------------------------------
  // Reset password form
  // ----------------------------------------

  const clearPasswordFields = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowPasswords(false);
  };

  // ----------------------------------------
  // Change account password
  // ----------------------------------------

  const handlePasswordChange = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (passwordRequest.current) {
      return;
    }

    setPasswordError("");
    setPasswordSuccess("");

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
        "New password is too long."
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

    // Confirm new password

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
        }
      );

      if (response.status === 401) {
        handleLogout();
        return;
      }

      if (response.status === 429) {
        throw new Error(
          "Too many attempts. Please try again later."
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

      clearPasswordFields();

      setPasswordSuccess(
        "Password changed successfully."
      );
    } catch (err) {
      setPasswordError(
        err instanceof TypeError
          ? "Unable to connect to the server."
          : err instanceof Error
            ? err.message
            : "Unable to change your password."
      );
    } finally {
      passwordRequest.current = false;
      setChangingPassword(false);
    }
  };

  // ----------------------------------------
  // Loading screen
  // ----------------------------------------

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-100">
        <p
          role="status"
          className="text-sm text-zinc-600"
        >
          Loading your profile...
        </p>
      </main>
    );
  }

  // ----------------------------------------
  // Profile error screen
  // ----------------------------------------

  if (loadError || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-5">

        <div className="w-full max-w-md rounded-xl bg-white p-8 text-center shadow-sm">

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
              onClick={() =>
                setRefreshKey((previous) => previous + 1)
              }
              className="rounded-lg bg-zinc-900 px-5 py-2 text-sm text-white hover:bg-zinc-700"
            >
              Try Again
            </button>

            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="rounded-lg border border-zinc-300 px-5 py-2 text-sm text-zinc-900 hover:bg-zinc-100"
            >
              Dashboard
            </button>

          </div>

        </div>

      </main>
    );
  }

  // ----------------------------------------
  // Account statistics
  // ----------------------------------------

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
    fullName.trim().replace(/\s+/g, " ") !==
    (profile.full_name || "");

  // ----------------------------------------
  // Page layout
  // ----------------------------------------

  return (
    <main className="min-h-screen bg-zinc-100 px-5 py-8 text-zinc-900">

      <div className="mx-auto max-w-5xl">

        {/* Header */}

        <header className="mb-8 flex flex-wrap items-center justify-between gap-5">

          <div>
            <h1 className="text-3xl font-bold">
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
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
            >
              Dashboard
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={busy}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              Logout
            </button>

          </div>

        </header>

        {/* Profile overview */}

        <section className="mb-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">

          <div className="flex flex-wrap items-center gap-5">

            {/* User avatar */}

            <div
              aria-hidden="true"
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-2xl font-bold text-white"
            >
              {getInitials(
                profile.full_name,
                profile.email
              )}
            </div>

            {/* User details */}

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

          {/* Missing name notification */}

          {!profile.full_name && (
            <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Complete your profile by adding your full
              name below.
            </div>
          )}

        </section>

        {/* Account statistics */}

        <div className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-3">

          {statistics.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => router.push(item.path)}
              disabled={busy}
              className="rounded-xl border border-zinc-200 bg-white p-6 text-left shadow-sm transition hover:border-zinc-400 hover:shadow-md disabled:opacity-50"
            >

              <p className="text-sm text-zinc-600">
                {item.label}
              </p>

              <p
                className={`mt-2 text-3xl font-bold ${item.color}`}
              >
                {item.value}
              </p>

              <p className="mt-3 text-xs font-medium text-zinc-500">
                View details →
              </p>

            </button>
          ))}

        </div>

        {/* Personal information */}

        <section className="mb-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">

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
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
              />
            </div>

            {/* Email address */}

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
                className="w-full rounded-lg border border-zinc-200 bg-zinc-100 px-4 py-3 text-sm text-zinc-600 outline-none"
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
                className="w-full rounded-lg border border-zinc-200 bg-zinc-100 px-4 py-3 text-sm text-zinc-600 outline-none"
              />
            </div>

            {/* Profile error */}

            {profileError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {profileError}
              </div>
            )}

            {/* Profile success */}

            {profileSuccess && (
              <div
                role="status"
                className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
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
                className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400"
              >
                {savingProfile
                  ? "Saving..."
                  : "Save Changes"}
              </button>

              <button
                type="button"
                onClick={handleResetProfile}
                disabled={busy}
                className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50"
              >
                Cancel
              </button>

            </div>

          </form>

        </section>

        {/* Account security */}

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">

          <h2 className="text-xl font-semibold">
            Change Password
          </h2>

          <p className="mt-2 text-sm text-zinc-600">
            Enter your current password to update your
            account password.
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
                  setCurrentPassword(event.target.value);
                  setPasswordError("");
                  setPasswordSuccess("");
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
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
                  setPasswordSuccess("");
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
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
                  setConfirmPassword(event.target.value);
                  setPasswordError("");
                  setPasswordSuccess("");
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
              />
            </div>

            {/* Show passwords */}

            <div className="flex items-center gap-2">

              <input
                id="showPasswords"
                type="checkbox"
                checked={showPasswords}
                disabled={busy}
                onChange={(event) =>
                  setShowPasswords(event.target.checked)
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
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {passwordError}
              </div>
            )}

            {/* Password success */}

            {passwordSuccess && (
              <div
                role="status"
                className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
              >
                {passwordSuccess}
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
                className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400"
              >
                {changingPassword
                  ? "Updating Password..."
                  : "Update Password"}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  clearPasswordFields();
                  setPasswordError("");
                  setPasswordSuccess("");
                }}
                className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50"
              >
                Clear
              </button>

            </div>

          </form>

        </section>

      </div>

    </main>
  );
}