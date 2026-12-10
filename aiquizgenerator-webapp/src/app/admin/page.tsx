"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type User = {
  user_id: number;
  name: string;
  email: string;
  role: "student" | "nastavnik" | "administrator";
  approved: boolean;
};

type Teacher = {
  user_id: number;
  name: string;
  email: string;
  approved: boolean;
};

export default function AdminPage() {
  const router = useRouter();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadPendingTeachers() {
      try {
        const userResponse = await fetch(
          "http://localhost:8000/auth/me",
          { credentials: "include" },
        );

        if (userResponse.status === 401) {
          router.replace("/login");
          return;
        }

        if (!userResponse.ok) {
          throw new Error("Nije moguće proveriti prijavljenog korisnika.");
        }

        const user: User = await userResponse.json();

        if (user.role !== "administrator" || !user.approved) {
          setError("Ova stranica je dostupna samo administratoru.");
          return;
        }

        const teachersResponse = await fetch(
          "http://localhost:8000/admin/teachers/pending",
          { credentials: "include" },
        );

        if (!teachersResponse.ok) {
          throw new Error("Nije moguće učitati nastavnike na čekanju.");
        }

        setTeachers(await teachersResponse.json());
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : "Došlo je do greške pri učitavanju.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadPendingTeachers();
  }, [router]);

  async function approveTeacher(userId: number) {
    setError("");
    setApprovingId(userId);

    try {
      const response = await fetch(
        `http://localhost:8000/admin/teachers/${userId}/approve`,
        {
          method: "PATCH",
          credentials: "include",
        },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.detail ?? "Odobravanje nije uspelo.");
      }

      setTeachers((currentTeachers) =>
        currentTeachers.filter((teacher) => teacher.user_id !== userId),
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Došlo je do greške pri odobravanju.",
      );
    } finally {
      setApprovingId(null);
    }
  }

  async function logout() {
    try {
      const response = await fetch("http://localhost:8000/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        setError("Odjava nije uspela.");
        return;
      }

      router.replace("/login");
    } catch {
      setError("Nije moguće povezati se sa serverom za odjavu.");
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="mx-auto w-full max-w-3xl border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <header className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-sm uppercase tracking-[0.12em] text-neutral-600">
              AI Quiz Generator
            </p>
            <h1 className="text-3xl font-semibold">
              Odobravanje nastavnika
            </h1>
          </div>

          <button
            type="button"
            onClick={logout}
            className="border border-[#242424] px-4 py-2 text-sm hover:bg-[#eadfd2]"
          >
            Odjavi se
          </button>
        </header>

        <Link href="/" className="mb-6 inline-block text-sm underline">
          Nazad na početnu
        </Link>

        {loading && <p>Učitavanje...</p>}

        {error && (
          <p className="mb-4 border border-red-700 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}

        {!loading && !error && teachers.length === 0 && (
          <p>Nema nastavnika koji čekaju odobrenje.</p>
        )}

        <ul className="space-y-4">
          {teachers.map((teacher) => (
            <li
              key={teacher.user_id}
              className="flex flex-col justify-between gap-4 border border-[#b8a28d] bg-[#eadfd2] p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-semibold">{teacher.name}</p>
                <p className="text-sm">{teacher.email}</p>
                <p className="mt-1 text-xs text-neutral-600">
                  ID: {teacher.user_id}
                </p>
              </div>

              <button
                type="button"
                onClick={() => approveTeacher(teacher.user_id)}
                disabled={approvingId === teacher.user_id}
                className="border border-[#242424] bg-[#242424] px-4 py-2 text-sm text-white hover:bg-[#d6bfa6] hover:text-[#242424] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {approvingId === teacher.user_id
                  ? "Odobravanje..."
                  : "Odobri"}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}