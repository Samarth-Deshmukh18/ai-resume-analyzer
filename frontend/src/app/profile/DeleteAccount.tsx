"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Trash2 } from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000/api/v1";

export default function DeleteAccount() {
  const router = useRouter();

  const requestPending = useRef(false);

  const [expanded, setExpanded] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const resetForm = () => {
    setPassword("");
    setConfirmation("");
    setError("");
    setExpanded(false);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  const handleDelete = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (requestPending.current) return;

    setError("");

    if (!password) {
      setError("Please enter your current password.");
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError("Password exceeds the permitted length.");
      return;
    }

    if (confirmation !== "DELETE") {
      setError("Type DELETE to confirm account deletion.");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      handleLogout();
      return;
    }

    requestPending.current = true;
    setDeleting(true);

    try {
      const response = await fetch(
        `${API_URL}/users/me`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            current_password: password,
            confirmation,
          }),
        }
      );

      if (response.status === 401) {
        handleLogout();
        return;
      }

      if (response.status === 429) {
        setError(
          "Too many attempts. Please try again later."
        );
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => null);

        setError(
          typeof data?.detail === "string"
            ? data.detail
            : "Unable to delete your account."
        );

        return;
      }

      resetForm();
      handleLogout();
    } catch {
      setError(
        "Unable to confirm account deletion. Check your connection and account status."
      );
    } finally {
      requestPending.current = false;
      setDeleting(false);
    }
  };

  return (
    <section className="mt-6 rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8">

      <div className="flex items-center gap-3">
        <AlertTriangle
          size={22}
          className="text-red-600"
        />

        <h2 className="text-xl font-semibold text-red-700">
          Danger Zone
        </h2>
      </div>

      <p className="mt-3 text-sm leading-6 text-zinc-600">
        Permanently delete your account and all associated
        resumes, analyses and job matches.
      </p>

      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-red-300 px-5 py-3 text-sm font-medium text-red-600 transition hover:bg-red-50"
        >
          <Trash2 size={17} />
          Delete Account
        </button>
      ) : (
        <form
          onSubmit={handleDelete}
          className="mt-6 space-y-5"
        >
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">

            <p className="font-semibold">
              This action is permanent and cannot be undone.
            </p>

            <p className="mt-3">
              The following information will be deleted:
            </p>

            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Your account and profile information</li>
              <li>All uploaded resume files</li>
              <li>All saved resume analyses</li>
              <li>All saved job matches</li>
            </ul>

          </div>

          <div>
            <label
              htmlFor="deletePassword"
              className="mb-2 block text-sm font-medium text-zinc-900"
            >
              Current password
            </label>

            <input
              id="deletePassword"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your current password"
              value={password}
              required
              disabled={deleting}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
              className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 disabled:opacity-50"
            />
          </div>

          <div>
            <label
              htmlFor="deleteConfirmation"
              className="mb-2 block text-sm font-medium text-zinc-900"
            >
              Type{" "}
              <span className="font-bold text-red-600">
                DELETE
              </span>{" "}
              to confirm
            </label>

            <input
              id="deleteConfirmation"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="DELETE"
              value={confirmation}
              required
              disabled={deleting}
              onChange={(event) => {
                setConfirmation(event.target.value);
                setError("");
              }}
              className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 disabled:opacity-50"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-3">

            <button
              type="submit"
              disabled={
                deleting ||
                !password ||
                confirmation !== "DELETE"
              }
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500"
            >
              <Trash2 size={17} />

              {deleting
                ? "Deleting Account..."
                : "Permanently Delete Account"}
            </button>

            <button
              type="button"
              onClick={resetForm}
              disabled={deleting}
              className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
            >
              Cancel
            </button>

          </div>
        </form>
      )}
    </section>
  );
}