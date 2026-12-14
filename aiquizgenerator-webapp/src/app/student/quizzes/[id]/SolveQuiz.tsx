"use client";

import AppHeader from "../../../../components/AppHeader";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { API_URL, readError } from "../../../../lib/api";

type StudentQuestion = {
  question_id: number;
  order: number;
  type: "visestruki_izbor" | "tacno_netacno" | "kratak_odgovor";
  text: string;
  options: string[] | null;
};

type StudentQuiz = {
  quiz_id: number;
  name: string;
  questions: StudentQuestion[];
};

export default function SolveQuiz() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const quizId = params.id;

  const [quiz, setQuiz] = useState<StudentQuiz | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmMissing, setConfirmMissing] = useState(0);

  useEffect(() => {
    setAnswers({});
    setSubmitting(false);
    setConfirmMissing(0);
    setError("");
    setLoading(true);
    async function loadQuiz() {
      try {
        const response = await fetch(`${API_URL}/student/quizzes/${quizId}`, {
          credentials: "include",
        });
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          throw new Error(await readError(response, "Kviz nije moguće učitati."));
        }
        setQuiz(await response.json());
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : "Greška pri učitavanju.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadQuiz();
  }, [quizId, router]);

  function setAnswer(questionId: number, value: string) {
    setAnswers((current) => ({ ...current, [questionId]: value }));
  }

  
    async function sendAnswers() {
    setConfirmMissing(0);
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch(
        `${API_URL}/student/quizzes/${quizId}/attempts`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            answers: Object.entries(answers).map(([questionId, answer]) => ({
              question_id: Number(questionId),
              answer,
            })),
          }),
        },
      );
      if (!response.ok) {
        throw new Error(await readError(response, "Predaja nije uspela."));
      }

      const result: { attempt_id: number } = await response.json();
      setSubmitting(false);
      router.replace(`/student/attempts/${result.attempt_id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Predaja nije uspela.");
      setSubmitting(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quiz) {
      return;
    }

    const answered = quiz.questions.filter(
      (q) => (answers[q.question_id] ?? "").trim() !== "",
    ).length;
    const missing = quiz.questions.length - answered;

    if (missing > 0) {
      setConfirmMissing(missing);
      return;
    }

    void sendAnswers();
  }


  return (
    <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="mx-auto w-full max-w-3xl border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <AppHeader
          active="student"
          backHref="/student"
          backLabel="Nazad na kvizove"
        />

        {loading && <p>Učitavanje kviza...</p>}

        {error && (
          <p className="mb-4 border border-red-700 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}

        {quiz && (
          <form onSubmit={submit}>
            <h1 className="mb-6 text-3xl font-semibold">{quiz.name}</h1>

            <ol className="space-y-5">
              {quiz.questions.map((question) => (
                <li
                  key={question.question_id}
                  className="border border-[#b8a28d] bg-[#eadfd2] p-4"
                >
                  <p className="mb-3 font-semibold">
                    {question.order}. {question.text}
                  </p>

                  {question.options ? (
                    <div className="space-y-2">
                      {question.options.map((option) => (
                        <label
                          key={option}
                          className="flex cursor-pointer items-center gap-2 text-sm"
                        >
                          <input
                            type="radio"
                            name={`q-${question.question_id}`}
                            value={option}
                            checked={answers[question.question_id] === option}
                            onChange={() =>
                              setAnswer(question.question_id, option)
                            }
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={answers[question.question_id] ?? ""}
                      onChange={(event) =>
                        setAnswer(question.question_id, event.target.value)
                      }
                      maxLength={500}
                      placeholder="Tvoj odgovor"
                      className="block w-full border border-[#b8a28d] bg-[#f4f3ef] px-3 py-2 text-sm"
                    />
                  )}
                </li>
              ))}
            </ol>

            {confirmMissing > 0 && (
              <div className="mt-6 border border-amber-700 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="mb-3">
                  Nisi odgovorio/la na {confirmMissing} pitanja. Neodgovorena
                  pitanja nose 0 poena.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void sendAnswers()}
                    className="border border-amber-800 bg-amber-800 px-4 py-2 text-white"
                  >
                    Predaj svejedno
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmMissing(0)}
                    className="border border-amber-800 px-4 py-2"
                  >
                    Vrati se na pitanja
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 w-full border border-[#242424] bg-[#242424] px-4 py-3 text-sm font-medium text-white hover:bg-[#d6bfa6] hover:text-[#242424] disabled:opacity-60"
            >
              {submitting ? "Predaja..." : "Predaj odgovore"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}