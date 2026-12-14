"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FormEvent, useState } from "react";
import AuthInput from "../../components/auth/AuthInput";
import { API_URL, readError } from "../../lib/api";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const formData = new FormData(event.currentTarget);

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });

      if (!response.ok) {
        setError(await readError(response, "Prijava nije uspela."));
        return;
      }

      const user: { role: string } = await response.json();

      if (user.role === "administrator") {
        router.replace("/admin");
      } else if (user.role === "nastavnik") {
        router.replace("/");
      } else {
        router.replace("/student");
      }
    } catch {
      setError("Server nije dostupan. Pokušaj ponovo za koji trenutak.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="w-full max-w-md border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <header className="mb-8">
          <p className="mb-2 text-sm uppercase tracking-[0.12em] text-neutral-500">
            AI Quiz Generator
          </p>
          <h1 className="text-3xl font-semibold">Prijavi se</h1>
        </header>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <AuthInput
            id="email"
            label="Email adresa"
            type="email"
            autoComplete="email"
          />
          <AuthInput
            id="password"
            label="Lozinka"
            type="password"
            autoComplete="current-password"
          />

          {error && (
            <p className="text-sm font-medium text-red-700">{error}</p>
          )}

          {success && (
            <p className="text-sm font-medium text-green-800">{success}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full border border-[#242424] bg-[#242424] px-4 py-3 text-sm font-medium text-white hover:bg-[#d6bfa6] hover:text-[#242424] disabled:opacity-60"
          >
            {submitting ? "Prijavljivanje..." : "Prijavi se"}
          </button>
        </form>

        <p className="mt-6 text-sm text-neutral-600">
          Nemaš nalog?{" "}
          <Link
            href="/register"
            className="font-medium text-[#242424] underline"
          >
            Registruj se
          </Link>
        </p>
      </section>
    </main>
  );
}