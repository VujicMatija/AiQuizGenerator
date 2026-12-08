import Link from "next/link";
import AuthInput from "../../components/auth/AuthInput";

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="w-full max-w-md border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <header className="mb-8">
          <p className="mb-2 text-sm uppercase tracking-[0.12em] text-neutral-500">
            AI Quiz Generator
          </p>
          <h1 className="text-3xl font-semibold">Napravi nalog</h1>

        </header>

        <form className="space-y-5">
        <AuthInput id="name" label="Ime i prezime" type="text" autoComplete="name" />
        <AuthInput id="email" label="Email adresa" type="email" autoComplete="email" />
        <AuthInput id="password" label="Lozinka" type="password" autoComplete="new-password"/>

          <div>
            <label htmlFor="role" className="block text-sm font-medium">
              Uloga
            </label>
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
          </div>

        

          <button
            type="button"
            className="w-full border border-[#242424] bg-[#242424] px-4 py-3 text-sm font-medium text-white hover:bg-[#d6bfa6] hover:text-[#242424]"
          >
            Napravi nalog
          </button>
        </form>

        <p className="mt-6 text-sm text-neutral-600">
          Već imaš nalog?{" "}
          <Link href="/login" className="font-medium text-[#242424] underline">
            Prijavi se
          </Link>
        </p>
      </section>
    </main>
  );
}