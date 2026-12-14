"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import QuestionEditor, {
  TYPE_LABELS,
} from "../../../components/quiz/QuestionEditor";
import type {
  QuestionInput,
  QuestionType,
} from "../../../components/quiz/QuestionEditor";
import { API_URL, readError } from "../../../lib/api";
import AppHeader from "../../../components/AppHeader";
import QuizStats from "../../../components/quiz/QuizStats";


type Question = {
  question_id: number;
  order: number;
  type: QuestionType;
  text: string;
  options: string[] | null;
  correct_answer: string;
  explanation: string | null;
};

type QuizDetail = {
  quiz_id: number;
  name: string;
  status: "u_izradi" | "nacrt" | "objavljen" | "neuspelo";
  created_at: string;
  questions: Question[];
};

const STATUS_LABELS: Record<QuizDetail["status"], string> = {
  u_izradi: "U izradi",
  nacrt: "Nacrt",
  objavljen: "Objavljen",
  neuspelo: "Neuspelo",
};

export default function QuizDetail() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const quizId = params.id;

  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadQuiz = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/quizzes/${quizId}`, {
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
  }, [quizId, router]);

  useEffect(() => {
    void loadQuiz();
  }, [loadQuiz]);

  async function saveQuestion(questionId: number, data: QuestionInput) {
    const response = await fetch(
      `${API_URL}/quizzes/${quizId}/questions/${questionId}`,
      {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      },
    );
    if (!response.ok) {
      throw new Error(await readError(response, "Izmena nije uspela."));
    }

    const updated: Question = await response.json();
    setQuiz((current) =>
      current && {
        ...current,
        questions: current.questions.map((q) =>
          q.question_id === questionId ? updated : q,
        ),
      },
    );
    setEditingId(null);
    setSuccess("Pitanje je sačuvano.");
  }

  async function addQuestion(data: QuestionInput) {
    const response = await fetch(`${API_URL}/quizzes/${quizId}/questions`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      throw new Error(await readError(response, "Dodavanje nije uspelo."));
    }

    const created: Question = await response.json();
    setQuiz((current) =>
      current && { ...current, questions: [...current.questions, created] },
    );
    setEditingId(null);
    setSuccess("Pitanje je dodato.");
  }

  async function runAction(
    action: () => Promise<Response>,
    fallback: string,
    onSuccess: () => void | Promise<void>,
  ) {
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const response = await action();
      if (!response.ok) {
        throw new Error(await readError(response, fallback));
      }
      await onSuccess();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  function deleteQuestion(question: Question) {
    if (!window.confirm(`Obrisati pitanje ${question.order}?`)) {
      return;
    }
    void runAction(
      () =>
        fetch(`${API_URL}/quizzes/${quizId}/questions/${question.question_id}`, {
          method: "DELETE",
          credentials: "include",
        }),
      "Brisanje pitanja nije uspelo.",
      async () => {
        await loadQuiz();
        setSuccess("Pitanje je obrisano.");
      },
    );
  }

  function publishQuiz() {
    if (
      !window.confirm(
        "Posle objavljivanja studenti vide kviz i pitanja se više ne mogu menjati. Nastaviti?",
      )
    ) {
      return;
    }
    void runAction(
      () =>
        fetch(`${API_URL}/quizzes/${quizId}/publish`, {
          method: "PATCH",
          credentials: "include",
        }),
      "Objavljivanje nije uspelo.",
      () => {
        setQuiz((current) => current && { ...current, status: "objavljen" });
        setEditingId(null);
        setSuccess("Kviz je objavljen.");
      },
    );
  }

  function deleteQuiz() {
    if (!window.confirm("Obrisati ceo kviz? Ova radnja se ne može poništiti.")) {
      return;
    }
    void runAction(
      () =>
        fetch(`${API_URL}/quizzes/${quizId}`, {
          method: "DELETE",
          credentials: "include",
        }),
      "Brisanje kviza nije uspelo.",
      () => router.replace("/quizzes"),
    );
  }

  const isDraft = quiz?.status === "nacrt";

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="mx-auto w-full max-w-4xl border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <AppHeader
          active="quizzes"
          backHref="/quizzes"
          backLabel="Nazad na kvizove"
        />

        {loading && <p>Učitavanje kviza...</p>}

        {error && (
          <p className="mb-4 border border-red-700 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        {success && (
          <p className="mb-4 border border-green-700 bg-green-50 p-3 text-sm text-green-800">
            {success}
          </p>
        )}

        {quiz && (
          <>
            <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-semibold">{quiz.name}</h1>
                <p className="mt-2 text-sm">
                  Status: <strong>{STATUS_LABELS[quiz.status]}</strong> ·
                  Pitanja: {quiz.questions.length}
                </p>
              </div>

              <div className="flex gap-3">
                {isDraft && (
                  <button
                    type="button"
                    onClick={publishQuiz}
                    disabled={busy || quiz.questions.length === 0}
                    className="border border-green-800 bg-green-800 px-4 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-60"
                  >
                    Objavi kviz
                  </button>
                )}
                <button
                  type="button"
                  onClick={deleteQuiz}
                  disabled={busy}
                  className="border border-red-800 px-4 py-2 text-sm text-red-800 hover:bg-red-800 hover:text-white disabled:opacity-60"
                >
                  Obriši kviz
                </button>
              </div>
            </header>

            {!isDraft && (
              <p className="mb-6 text-sm">
                Kviz nije u statusu nacrta, pa se pitanja ne mogu menjati.
              </p>
            )}

            
            {quiz.status === "objavljen" && <QuizStats quizId={quizId} />}

            <ol className="space-y-4">
              {quiz.questions.map((question) => (
                <li
                  key={question.question_id}
                  className="border border-[#b8a28d] bg-[#eadfd2] p-4"
                >
                  {editingId === question.question_id ? (
                    <QuestionEditor
                      initial={question}
                      submitLabel="Sačuvaj izmene"
                      onSave={(data) => saveQuestion(question.question_id, data)}
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <>
                      <p className="mb-1 text-xs uppercase tracking-wide text-neutral-600">
                        {question.order}. {TYPE_LABELS[question.type]}
                      </p>
                      <p className="mb-3 font-semibold">{question.text}</p>

                      {question.options ? (
                        <ul className="mb-3 space-y-1 text-sm">
                          {question.options.map((option) => (
                            <li
                              key={option}
                              className={
                                option === question.correct_answer
                                  ? "font-semibold text-green-800"
                                  : ""
                              }
                            >
                              {option === question.correct_answer ? "✓ " : "• "}
                              {option}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mb-3 text-sm font-semibold text-green-800">
                          Tačan odgovor: {question.correct_answer}
                        </p>
                      )}

                      {question.explanation && (
                        <p className="mb-3 text-sm italic">
                          Objašnjenje: {question.explanation}
                        </p>
                      )}

                      {isDraft && editingId === null && (
                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSuccess("");
                              setEditingId(question.question_id);
                            }}
                            className="border border-[#242424] px-3 py-1 text-sm hover:bg-[#d6bfa6]"
                          >
                            Izmeni
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteQuestion(question)}
                            disabled={busy}
                            className="border border-red-800 px-3 py-1 text-sm text-red-800 hover:bg-red-800 hover:text-white disabled:opacity-60"
                          >
                            Obriši
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ol>

            {isDraft && (
              <div className="mt-6">
                {editingId === "new" ? (
                  <QuestionEditor
                    submitLabel="Dodaj pitanje"
                    onSave={addQuestion}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  editingId === null && (
                    <button
                      type="button"
                      onClick={() => {
                        setSuccess("");
                        setEditingId("new");
                      }}
                      className="border border-[#242424] bg-[#242424] px-4 py-2 text-sm text-white hover:bg-[#d6bfa6] hover:text-[#242424]"
                    >
                      + Dodaj svoje pitanje
                    </button>
                  )
                )}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}