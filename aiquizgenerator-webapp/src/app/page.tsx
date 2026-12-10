"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type User = {
  user_id: number;
  name: string;
  email: string;
  role: "student" | "nastavnik" | "administrator";
  approved: boolean;
};

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      const response = await fetch("http://localhost:8000/auth/me", {
        credentials: "include",
      });

      if (response.ok) {
        setUser(await response.json());
      } else {
        setUser(null);
      }

      setLoading(false);
    }

    loadUser();
  }, []);

  async function logout() {
    await fetch("http://localhost:8000/auth/logout", {
      method: "POST",
      credentials: "include",
    });

    setUser(null);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="w-full max-w-md border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <h1 className="mb-6 text-3xl font-semibold">AI Quiz Generator</h1>

        {loading && <p>Provjera prijave...</p>}

        {!loading && !user && (
          <div className="space-y-3">
            <p>Niste prijavljeni.</p>
            <Link
              href="/login"
              className="block border border-[#242424] bg-[#242424] px-4 py-3 text-center text-sm font-medium text-white"
            >
              Prijavi se
            </Link>
            <Link
              href="/register"
              className="block border border-[#242424] px-4 py-3 text-center text-sm font-medium"
            >
              Registruj se
            </Link>
          </div>
        )}

        {!loading && user && (
          <div className="space-y-4">
            <p>
              Prijavljen/a: <strong>{user.name}</strong>
            </p>
            <p>Email: {user.email}</p>
            <p>Uloga: {user.role}</p>
            <p>Status: {user.approved ? "Odobren" : "Čeka odobrenje"}</p>

            <button
              type="button"
              onClick={logout}
              className="w-full border border-[#242424] bg-[#242424] px-4 py-3 text-sm font-medium text-white"
            >
              Odjavi se
            </button>
          </div>
        )}
      </section>
    </main>
  );
}