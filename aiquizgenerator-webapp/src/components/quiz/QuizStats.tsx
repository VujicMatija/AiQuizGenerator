"use client";

import { useEffect, useState } from "react";
import { API_URL, readError } from "../../lib/api";

type QuestionStat = {
  question_id: number;
  order: number;
  text: string;
  correct_count: number;
  wrong_count: number;
  error_rate: number;
};

type Stats = {
  attempt_count: number;
  student_count: number;
  max_points: number;
  average_points: number;
  average_percent: number;
  questions: QuestionStat[];
};

export default function QuizStats({ quizId }: { quizId: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadStats() {
      setError("");
      try {
        const response = await fetch(`${API_URL}/quizzes/${quizId}/stats`, {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error(
            await readError(response, "Statistiku nije moguće učitati."),
          );
        }
        setStats(await response.json());
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : "Greška pri učitavanju.",
        );
      }
    }

    void loadStats();
  }, [quizId]);

  if (error) {
    return (
      <p className="mb-6 border border-red-700 bg-red-50 p-3 text-sm text-red-800">
        {error}
      </p>
    );
  }

  if (!stats) {
    return <p className="mb-6 text-sm">Učitavanje statistike...</p>;
  }

  return (
    <section className="mb-8 border border-[#b8a28d] bg-[#eadfd2] p-5">
      <h2 className="mb-4 text-xl font-semibold">Statistika</h2>

      {stats.attempt_count === 0 ? (
        <p className="text-sm">Još niko nije rešavao ovaj kviz.</p>
      ) : (
        <>
          <dl className="mb-6 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-neutral-600">Broj pokušaja</dt>
              <dd className="text-2xl font-semibold">{stats.attempt_count}</dd>
            </div>
            <div>
              <dt className="text-neutral-600">Broj studenata</dt>
              <dd className="text-2xl font-semibold">{stats.student_count}</dd>
            </div>
            <div>
              <dt className="text-neutral-600">Prosečan rezultat</dt>
              <dd className="text-2xl font-semibold">
                {stats.average_points} / {stats.max_points}
                <span className="ml-2 text-base font-normal">
                  ({stats.average_percent}%)
                </span>
              </dd>
            </div>
          </dl>

          <h3 className="mb-2 font-semibold">
            Pitanja po procentu grešaka
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#b8a28d]">
                  <th className="py-2 pr-3">Pitanje</th>
                  <th className="py-2 pr-3 text-right">Tačno</th>
                  <th className="py-2 pr-3 text-right">Netačno</th>
                  <th className="py-2 text-right">Greška</th>
                </tr>
              </thead>
              <tbody>
                {stats.questions.map((question) => (
                  <tr
                    key={question.question_id}
                    className={`border-b border-[#d8d6d0] ${
                      question.error_rate >= 50 ? "text-red-800" : ""
                    }`}
                  >
                    <td className="py-2 pr-3">
                      {question.order}. {question.text}
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {question.correct_count}
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {question.wrong_count}
                    </td>
                    <td className="py-2 text-right font-semibold">
                      {question.error_rate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-neutral-600">
            Neodgovorena pitanja računaju se kao netačna. Crveno su označena
            pitanja na kojima greši polovina ili više pokušaja.
          </p>
        </>
      )}
    </section>
  );
}