"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { API_URL, readError } from "../../lib/api";

type PublishedQuiz = {
  quiz_id: number;
  name: string;
  teacher_name: string;
  question_count: number;
  created_at: string;
};

type AttemptSummary = {
  attempt_id: number;
  quiz_id: number;
  quiz_name: string;
  points: number;
  max_points: number;
  submitted_at: string;
};

export default function StudentHomePage() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<PublishedQuiz[]>([]);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadPage() {
      try {
        const [quizzesResponse, attemptsResponse] = await Promise.all([
          fetch(`${API_URL}/student/quizzes`, { credentials: "include" }),
          fetch(`${API_URL}/student/attempts`, { credentials: "include" }),
        ]);

        if (quizzesResponse.status === 401) {
          router.replace("/login");
          return;
        }
        if (!quizzesResponse.ok) {
          throw new Error(
            await readError(quizzesResponse, "Nije moguće učitati kvizove."),
          );
        }
        if (!attemptsResponse.ok) {
          throw new Error(
            await readError(attemptsResponse, "Nije moguće učitati istoriju."),
          );
        }

        setQuizzes(await quizzesResponse.json());
        setAttempts(await attemptsResponse.json());
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : "Greška pri učitavanju.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadPage();
  }, [router]);

  async function logout() {
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
    router.replace("/login");
  }

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="mx-auto w-full max-w-4xl border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-sm uppercase tracking-[0.12em] text-neutral-600">
              AI Quiz Generator
            </p>
            <h1 className="text-3xl font-semibold">Kvizovi</h1>
          </div>
          <button
            type="button"
            onClick={logout}
            className="border border-[#242424] px-4 py-2 text-sm hover:bg-[#eadfd2]"
          >
            Odjavi se
          </button>
        </header>

        {loading && <p>Učitavanje...</p>}

        {error && (
          <p className="mb-4 border border-red-700 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}

        {!loading && !error && (
          <>
            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold">Dostupni kvizovi</h2>

              {quizzes.length === 0 ? (
                <p>Trenutno nema objavljenih kvizova.</p>
              ) : (
                <ul className="space-y-4">
                  {quizzes.map((quiz) => (
                    <li
                      key={quiz.quiz_id}
                      className="flex flex-col justify-between gap-4 border border-[#b8a28d] bg-[#eadfd2] p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-semibold">{quiz.name}</p>
                        <p className="text-sm">
                          Nastavnik: {quiz.teacher_name} · Pitanja:{" "}
                          {quiz.question_count}
                        </p>
                      </div>
                      <Link
                        href={`/student/quizzes/${quiz.quiz_id}`}
                        className="border border-[#242424] bg-[#242424] px-4 py-2 text-center text-sm text-white hover:bg-[#d6bfa6] hover:text-[#242424]"
                      >
                        Reši kviz
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className="mb-4 text-xl font-semibold">Moji pokušaji</h2>

              {attempts.length === 0 ? (
                <p>Još nisi rešavao/la nijedan kviz.</p>
              ) : (
                <ul className="space-y-3">
                  {attempts.map((attempt) => (
                    <li
                      key={attempt.attempt_id}
                      className="flex flex-col justify-between gap-3 border border-[#b8a28d] bg-[#eadfd2] p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-semibold">{attempt.quiz_name}</p>
                        <p className="text-sm">
                          {new Date(attempt.submitted_at).toLocaleString("sr-RS")}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-semibold">
                          {attempt.points} / {attempt.max_points}
                          {attempt.max_points > 0 &&
                            ` (${Math.round(
                              (attempt.points / attempt.max_points) * 100,
                            )}%)`}
                        </span>
                        <Link
                          href={`/student/attempts/${attempt.attempt_id}`}
                          className="border border-[#242424] px-4 py-1 text-sm hover:bg-[#d6bfa6]"
                        >
                          Detalji
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}