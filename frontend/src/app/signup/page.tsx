"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000/api/v1";

export default function SignupPage() {
  const router = useRouter();

  const requestInProgress = useRef(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Handle account registration

  const handleSignup = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (requestInProgress.current) return;

    setError("");

    const trimmedEmail = email.trim();

    const cleanedName = fullName
      .trim()
      .replace(/\s+/g, " ");

    // Validate full name

    if (!cleanedName) {
      setError("Please enter your full name.");
      return;
    }

    if (Array.from(cleanedName).length > 100) {
      setError(
        "Full name must not exceed 100 characters."
      );
      return;
    }

    // Validate email

    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    // Validate password

    if (!password.trim()) {
      setError("Please enter a valid password.");
      return;
    }

    if (Array.from(password).length < 8) {
      setError(
        "Password must contain at least 8 characters."
      );
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError(
        "Password is too long. Please use a shorter password."
      );
      return;
    }

    // Confirm password

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    // Prevent duplicate registration requests

    requestInProgress.current = true;
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            full_name: cleanedName,
            email: trimmedEmail,
            password: password,
          }),
        }
      );

      const data = await response.json().catch(() => null);

      // Handle duplicate email

      if (
        response.status === 400 ||
        response.status === 409
      ) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Unable to create your account."
        );
      }

      // Handle validation errors

      if (response.status === 422) {
        throw new Error(
          "Please enter valid registration details."
        );
      }

      // Handle rate limiting

      if (response.status === 429) {
        throw new Error(
          "Too many registration attempts. Please try again later."
        );
      }

      // Handle server errors

      if (!response.ok) {
        throw new Error(
          "Registration failed. Please try again."
        );
      }

      // Validate authentication token

      if (
        typeof data?.access_token !== "string" ||
        !data.access_token.trim()
      ) {
        throw new Error(
          "Account created. Please log in to continue."
        );
      }

      // Save authentication token

      try {
        localStorage.setItem(
          "token",
          data.access_token
        );
      } catch {
        throw new Error(
          "Account created, but your browser could not save the session. Please log in."
        );
      }

      // Redirect to dashboard

      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Unable to connect to the server. Please try again."
          : err instanceof Error
            ? err.message
            : "Something went wrong. Please try again."
      );

      requestInProgress.current = false;
      setLoading(false);
    }
  };

  // Page layout

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-5 py-10 text-zinc-900">

      <div className="w-full max-w-md">

        {/* Application name */}

        <div className="mb-8 text-center">
          <Link
            href="/"
            className="text-2xl font-bold tracking-tight text-zinc-900"
          >
            AI Resume Analyzer
          </Link>
        </div>

        {/* Signup card */}

        <div className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm sm:p-9">

          <h1 className="text-3xl font-bold tracking-tight">
            Create your account
          </h1>

          <p className="mt-2 text-sm leading-6 text-zinc-600">
            Get started with AI-powered resume analysis
            and job matching.
          </p>

          {/* Registration form */}

          <form
            onSubmit={handleSignup}
            className="mt-7 space-y-5"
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
                maxLength={100}
                required
                disabled={loading}
                onChange={(event) => {
                  setFullName(event.target.value);
                  setError("");
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
              />
            </div>

            {/* Email address */}

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium"
              >
                Email address
              </label>

              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email"
                value={email}
                required
                disabled={loading}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
              />
            </div>

            {/* Password */}

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium"
              >
                Password
              </label>

              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Create a password"
                value={password}
                required
                disabled={loading}
                aria-describedby="passwordHelp"
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
              />

              <p
                id="passwordHelp"
                className="mt-2 text-xs text-zinc-500"
              >
                Use at least 8 characters.
              </p>
            </div>

            {/* Confirm password */}

            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-2 block text-sm font-medium"
              >
                Confirm password
              </label>

              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Enter your password again"
                value={confirmPassword}
                required
                disabled={loading}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setError("");
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
              />
            </div>

            {/* Show passwords */}

            <div className="flex items-center gap-2">
              <input
                id="showPassword"
                type="checkbox"
                checked={showPassword}
                disabled={loading}
                onChange={(event) =>
                  setShowPassword(event.target.checked)
                }
                className="h-4 w-4 cursor-pointer accent-zinc-900"
              />

              <label
                htmlFor="showPassword"
                className="cursor-pointer text-sm text-zinc-600"
              >
                Show passwords
              </label>
            </div>

            {/* Error notification */}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {/* Create account button */}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400"
            >
              {loading
                ? "Creating account..."
                : "Create Account"}
            </button>

          </form>

          {/* Login navigation */}

          <div className="mt-7 border-t border-zinc-200 pt-6 text-center">
            <p className="text-sm text-zinc-600">
              Already have an account?{" "}

              <Link
                href="/login"
                className="font-semibold text-zinc-900 underline-offset-4 hover:underline"
              >
                Log in
              </Link>
            </p>
          </div>

        </div>

        {/* Back to home */}

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-sm text-zinc-500 hover:text-zinc-900"
          >
            Back to home
          </Link>
        </div>

      </div>

    </main>
  );
}