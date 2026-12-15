"use client";

import AppHeader from "../../../../components/AppHeader";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { API_URL, readError } from "../../../../lib/api";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Loading from "@/components/ui/Loading";
import PageLayout from "@/components/ui/PageLayout";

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
    <PageLayout width="md">
      <AppHeader
        active="student"
        backHref="/student"
        backLabel="Nazad na kvizove"
      />

      {loading && <Loading text="Učitavanje kviza..." />}

      {error && (
        <Alert type="error">
          {error}
        </Alert>
      )}

      {quiz && (
        <form onSubmit={submit}>
          <h1 className="mb-6 text-3xl font-semibold">{quiz.name}</h1>

          <ol className="space-y-5">
            {quiz.questions.map((question) => (
              <Card
                key={question.question_id}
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
              </Card>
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

          <Button
            size="lg"
            className="mt-6"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Predaja..." : "Predaj odgovore"}
          </Button>
        </form>
      )}
    </PageLayout>
  );
}