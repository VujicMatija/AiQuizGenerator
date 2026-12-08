import Link from "next/link";
import AuthInput from "../../components/auth/AuthInput";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="w-full max-w-md border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <header className="mb-8">
          <p className="mb-2 text-sm uppercase tracking-[0.12em] text-neutral-500">
            AI Quiz Generator
          </p>
          <h1 className="text-3xl font-semibold">Prijavi se</h1>
        </header>

        <form className="space-y-5">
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

          <button
            type="button"
            className="w-full border border-[#242424] bg-[#242424] px-4 py-3 text-sm font-medium text-white hover:bg-[#d6bfa6] hover:text-[#242424]"
          >
            Prijavi se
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