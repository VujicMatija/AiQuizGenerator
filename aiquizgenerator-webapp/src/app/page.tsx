"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { API_URL } from "../lib/api";

type User = {
  user_id: number;
  name: string;
  email: string;
  role: "student" | "nastavnik" | "administrator";
  approved: boolean;
};

const cardLink =
  "block border border-[#b8a28d] bg-[#eadfd2] p-5 hover:bg-[#f4f3ef]";

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      setLoading(true);
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          credentials: "include",
        });

        if (!response.ok) {
          setUser(null);
          return;
        }

        const current: User = await response.json();

        if (current.role === "student") {
          router.replace("/student");
          return;
        }
        if (current.role === "administrator") {
          router.replace("/admin");
          return;
        }

        setUser(current);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    void loadUser();
  }, [router]);

  async function logout() {
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
    setUser(null);
    router.replace("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="w-full max-w-md border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <p className="mb-2 text-sm uppercase tracking-[0.12em] text-neutral-600">
          AI Quiz Generator
        </p>

        {loading && <p>Učitavanje...</p>}

        {!loading && !user && (
          <>
            <h1 className="mb-6 text-3xl font-semibold">Dobro došli</h1>
            <div className="space-y-3">
              <Link
                href="/login"
                className="block border border-[#242424] bg-[#242424] px-4 py-3 text-center text-sm font-medium text-white hover:bg-[#d6bfa6] hover:text-[#242424]"
              >
                Prijavi se
              </Link>
              <Link
                href="/register"
                className="block border border-[#242424] px-4 py-3 text-center text-sm font-medium hover:bg-[#eadfd2]"
              >
                Registruj se
              </Link>
            </div>
          </>
        )}

        {!loading && user && user.role === "nastavnik" && (
          <>
            <h1 className="mb-1 text-3xl font-semibold">Zdravo, {user.name}</h1>
            <p className="mb-6 text-sm">{user.email}</p>

            {user.approved ? (
              <div className="mb-6 space-y-3">
                <Link href="/materials" className={cardLink}>
                  <p className="font-semibold">Moji materijali</p>
                  <p className="text-sm">
                    Otpremi PDF ili Markdown materijale za kvizove.
                  </p>
                </Link>
                <Link href="/quizzes" className={cardLink}>
                  <p className="font-semibold">Moji kvizovi</p>
                  <p className="text-sm">
                    Napravi, uredi i objavi kvizove, i prati statistiku.
                  </p>
                </Link>
              </div>
            ) : (
              <div className="mb-6 border border-amber-700 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="mb-1 font-semibold">Nalog čeka odobrenje</p>
                <p>
                  Administrator još nije odobrio tvoj nastavnički nalog. Kada
                  ga odobri, ovde ćeš moći da otpremaš materijale i praviš
                  kvizove.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={logout}
              className="w-full border border-[#242424] bg-[#242424] px-4 py-3 text-sm font-medium text-white hover:bg-[#d6bfa6] hover:text-[#242424]"
            >
              Odjavi se
            </button>
          </>
        )}
      </section>
    </main>
  );
}