"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000/api/v1";

export default function LoginPage() {
  const router = useRouter();

  const requestInProgress = useRef(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [loading, setLoading] = useState(false);

  const [checkingSession, setCheckingSession] =
    useState(true);

  const [error, setError] = useState("");

  // ----------------------------------------
  // Verify existing authentication session
  // ----------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    async function verifySession() {
      try {
        const token = localStorage.getItem("token");

        if (
          !token ||
          token === "undefined" ||
          token === "null"
        ) {
          localStorage.removeItem("token");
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

        if (response.ok) {
          router.replace("/dashboard");
          return;
        }

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          localStorage.removeItem("token");
        }
      } catch {
        if (!controller.signal.aborted) {
          setError(
            "Unable to verify your session. Please log in again."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setCheckingSession(false);
        }
      }
    }

    verifySession();

    return () => {
      controller.abort();
    };
  }, [router]);

  // ----------------------------------------
  // Handle login
  // ----------------------------------------

  const handleLogin = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (requestInProgress.current) {
      return;
    }

    setError("");

    const trimmedEmail = email.trim();

    // Validate email

    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    // Validate password

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError("Password exceeds the permitted length.");
      return;
    }

    // Prevent simultaneous login requests

    requestInProgress.current = true;
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: trimmedEmail,
            password: password,
          }),
        }
      );

      const data = await response.json().catch(() => null);

      // Invalid credentials

      if (response.status === 401) {
        throw new Error(
          "Invalid email or password."
        );
      }

      // Invalid input

      if (response.status === 422) {
        throw new Error(
          "Please enter a valid email address and password."
        );
      }

      // Too many requests

      if (response.status === 429) {
        throw new Error(
          "Too many login attempts. Please try again later."
        );
      }

      // Server errors

      if (!response.ok) {
        throw new Error(
          "Unable to log in. Please try again."
        );
      }

      // Validate authentication token

      if (
        typeof data?.access_token !== "string" ||
        !data.access_token.trim()
      ) {
        throw new Error(
          "Invalid authentication response. Please try again."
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
          "Unable to save your session. Please check your browser settings."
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
          Checking your session...
        </p>
      </main>
    );
  }

  // ----------------------------------------
  // Login page layout
  // ----------------------------------------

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

        {/* Login card */}

        <div className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm sm:p-9">

          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back
          </h1>

          <p className="mt-2 text-sm leading-6 text-zinc-600">
            Log in to access your resumes, AI analysis
            and job matches.
          </p>

          {/* Login form */}

          <form
            onSubmit={handleLogin}
            className="mt-7 space-y-5"
          >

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
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                required
                disabled={loading}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 disabled:opacity-50"
              />
            </div>

            {/* Show password */}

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
                Show password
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

            {/* Login button */}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400"
            >
              {loading
                ? "Logging in..."
                : "Log in"}
            </button>

          </form>

          {/* Signup navigation */}

          <div className="mt-7 border-t border-zinc-200 pt-6 text-center">
            <p className="text-sm text-zinc-600">
              Don&apos;t have an account?{" "}

              <Link
                href="/signup"
                className="font-semibold text-zinc-900 underline-offset-4 hover:underline"
              >
                Create Account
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