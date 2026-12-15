"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import AuthInput from "../../components/auth/AuthInput";
import { API_URL, readError } from "../../lib/api";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import PageLayout from "@/components/ui/PageLayout";
import FormField from "@/components/ui/FormField";

export default function RegisterPage() {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const role = formData.get("role");

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          password: formData.get("password"),
          role,
        }),
      });

      if (!response.ok) {
        setError(await readError(response, "Registracija nije uspela."));
        return;
      }

      setSuccess(
        role === "nastavnik"
          ? "Nalog je uspešno napravljen. Nastavnički nalog čeka odobrenje administratora."
          : "Nalog je uspešno napravljen. Sada se možeš prijaviti.",
      );
      form.reset();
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
        <h1 className="text-3xl font-semibold">Napravi nalog</h1>
      </header>

      <form className="space-y-5" onSubmit={handleSubmit}>
        <AuthInput
          id="name"
          label="Ime i prezime"
          type="text"
          autoComplete="name"
        />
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
          autoComplete="new-password"
        />

        <FormField label="Uloga">
          <select
            id="role"
            name="role"
            defaultValue=""
            required
            className="mt-2 w-full border border-neutral-300 bg-[#eadfd2] px-3 py-2.5 text-sm focus:border-black focus:outline-none"
          >
            <option value="" disabled>
              Izaberi ulogu
            </option>
            <option value="student">Student</option>
            <option value="nastavnik">Nastavnik</option>
            </select>
          </FormField>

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
          {submitting ? "Pravljenje naloga..." : "Napravi nalog"}
        </Button>
      </form>

      <p className="mt-6 text-sm text-neutral-600">
        Već imaš nalog?{" "}
        <Link
          href="/login"
          className="font-medium text-[#242424] underline"
        >
          Prijavi se
        </Link>
      </p>
    </PageLayout>
  );
}