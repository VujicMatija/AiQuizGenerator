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
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import Card from "@/components/ui/Card";
import Loading from "@/components/ui/Loading";
import PageLayout from "@/components/ui/PageLayout";
import { useConfirm } from "@/components/ui/ConfirmDialog";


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

export default function QuizDetail() {
  const router = useRouter();
  const { askConfirm, dialog } = useConfirm();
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

  async function deleteQuestion(question: Question) {
    if (
      !(await askConfirm(`Obrisati pitanje ${question.order}?`, {
        confirmLabel: "Obriši",
      }))
    ) {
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

  async function publishQuiz() {
    if (
      !(await askConfirm(
        "Posle objavljivanja studenti vide kviz i pitanja se više ne mogu menjati. Nastaviti?",
        { confirmLabel: "Objavi", danger: false },
      ))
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

  async function deleteQuiz() {
    if (
      !(await askConfirm("Obrisati ceo kviz? Ova radnja se ne može poništiti.", {
        confirmLabel: "Obriši",
      }))
    ) {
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
    <PageLayout>
      <AppHeader
        active="quizzes"
        backHref="/quizzes"
        backLabel="Nazad na kvizove"
      />

      {loading && <Loading text="Učitavanje kviza..." />}

      {error && (
        <Alert type="error">
          {error}
        </Alert>
      )}
      {success && (
        <Alert type="success">
          {success}
        </Alert>
      )}

      {quiz && (
        <>
          <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold">{quiz.name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                <StatusBadge status={quiz.status} />
                <span>Pitanja: {quiz.questions.length}</span>
              </div>
            </div>

            <div className="flex gap-3">
              {isDraft && (
                <Button
                  variant="success"
                  onClick={publishQuiz}
                  disabled={busy || quiz.questions.length === 0}
                >
                  Objavi kviz
                </Button>
              )}
              <Button
                variant="danger"
                onClick={deleteQuiz}
                disabled={busy}
              >
                Obriši kviz
              </Button>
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
              <Card
                key={question.question_id}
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
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => deleteQuestion(question)}
                          disabled={busy}
                        >
                          Obriši
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </Card>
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
                  <Button
                    onClick={() => {
                      setSuccess("");
                      setEditingId("new");
                    }}
                  >
                    + Dodaj svoje pitanje
                  </Button>
                )
              )}
            </div>
          )}
        </>
      )}
      {dialog}
    </PageLayout>
  );
}