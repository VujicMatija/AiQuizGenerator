"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { API_URL, readError } from "../../lib/api";
import AppHeader from "../../components/AppHeader";
import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";
import Loading from "@/components/ui/Loading";
import PageLayout from "@/components/ui/PageLayout";
import LinkButton from "@/components/ui/LinkButton";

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

  return (
    <PageLayout>
      <AppHeader active="student" />

      <h1 className="mb-6 text-3xl font-semibold">Kvizovi</h1>

      {loading && <Loading />}

      {error && (
        <Alert type="error">
          {error}
        </Alert>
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
                  <Card
                    key={quiz.quiz_id} row className="sm:gap-4"
                  >
                    <div>
                      <p className="font-semibold">{quiz.name}</p>
                      <p className="text-sm">
                        Nastavnik: {quiz.teacher_name} · Pitanja:{" "}
                        {quiz.question_count}
                      </p>
                    </div>
                    <LinkButton href={`/student/quizzes/${quiz.quiz_id}`}>
                      Reši kviz
                    </LinkButton>
                  </Card>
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
                  <Card
                    key={attempt.attempt_id} row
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
                      <LinkButton
                        href={`/student/attempts/${attempt.attempt_id}`}
                        variant="secondary"
                        size="sm"
                      >
                        Detalji
                      </LinkButton>
                    </div>
                  </Card>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </PageLayout>
  );
}