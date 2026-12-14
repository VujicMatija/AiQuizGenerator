"use client";

import AppHeader from "../../../../components/AppHeader";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { API_URL, readError } from "../../../../lib/api";

type QuestionResult = {
  question_id: number;
  order: number;
  text: string;
  your_answer: string | null;
  correct_answer: string;
  correct: boolean;
  explanation: string | null;
};

type Result = {
  attempt_id: number;
  quiz_name: string;
  points: number;
  max_points: number;
  submitted_at: string;
  questions: QuestionResult[];
};

export default function AttemptResult() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const attemptId = params.id;

  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadResult() {
      try {
        const response = await fetch(
          `${API_URL}/student/attempts/${attemptId}`,
          { credentials: "include" },
        );
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          throw new Error(
            await readError(response, "Rezultat nije moguće učitati."),
          );
        }
        setResult(await response.json());
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : "Greška pri učitavanju.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadResult();
  }, [attemptId, router]);

  const percent =
    result && result.max_points > 0
      ? Math.round((result.points / result.max_points) * 100)
      : 0;

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="mx-auto w-full max-w-3xl border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <AppHeader
          active="student"
          backHref="/student"
          backLabel="Nazad na kvizove"
        />

        {loading && <p>Učitavanje rezultata...</p>}

        {error && (
          <p className="mb-4 border border-red-700 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}

        {result && (
          <>
            <header className="mb-6">
              <h1 className="text-3xl font-semibold">{result.quiz_name}</h1>
              <p className="mt-3 text-2xl font-semibold">
                {result.points} / {result.max_points} poena ({percent}%)
              </p>
              <p className="mt-1 text-sm">
                Predato:{" "}
                {new Date(result.submitted_at).toLocaleString("sr-RS")}
              </p>
            </header>

            <ol className="space-y-4">
              {result.questions.map((question) => (
                <li
                  key={question.question_id}
                  className={`border-l-4 bg-[#eadfd2] p-4 ${
                    question.correct ? "border-green-700" : "border-red-700"
                  }`}
                >
                  <p className="mb-2 font-semibold">
                    {question.order}. {question.text}
                  </p>

                  <p
                    className={`text-sm ${
                      question.correct ? "text-green-800" : "text-red-800"
                    }`}
                  >
                    {question.correct ? "✓ " : "✗ "}
                    Tvoj odgovor: {question.your_answer ?? "Bez odgovora"}
                  </p>

                  {!question.correct && (
                    <p className="text-sm font-semibold text-green-800">
                      Tačan odgovor: {question.correct_answer}
                    </p>
                  )}

                  {question.explanation && (
                    <p className="mt-2 text-sm italic">
                      Objašnjenje: {question.explanation}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </main>
  );
}