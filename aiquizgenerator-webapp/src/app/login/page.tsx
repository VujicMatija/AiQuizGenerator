"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FormEvent, useState } from "react";
import AuthInput from "../../components/auth/AuthInput";
import { API_URL, readError } from "../../lib/api";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import PageLayout from "@/components/ui/PageLayout";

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
    <PageLayout width="sm">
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
          <Alert type="error">{error}</Alert>
        )}

        {success && (
          <Alert type="success">{success}</Alert>
        )}

        <Button
          size="lg"
          type="submit"
          disabled={submitting}
        >
          {submitting ? "Prijavljivanje..." : "Prijavi se"}
        </Button>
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
    </PageLayout>
  );
}