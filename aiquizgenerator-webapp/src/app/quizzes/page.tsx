"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

import { API_URL, readError } from "../../lib/api";
import RetryQuizForm from "../../components/quiz/RetryQuizForm";
import AppHeader from "../../components/AppHeader";

type User = {
  name: string;
  role: "student" | "nastavnik" | "administrator";
  approved: boolean;
};

type Material = {
  material_id: number;
  name: string;
};

type Quiz = {
  quiz_id: number;
  name: string;
  status: "u_izradi" | "nacrt" | "objavljen" | "neuspelo";
  material_id: number;
  created_at: string;
  question_count: number;
};

const TYPE_LABELS: Record<string, string> = {
  visestruki_izbor: "Višestruki izbor",
  tacno_netacno: "Tačno / netačno",
  kratak_odgovor: "Kratak odgovor",
};

const STATUS_LABELS: Record<Quiz["status"], string> = {
  u_izradi: "U izradi...",
  nacrt: "Nacrt",
  objavljen: "Objavljen",
  neuspelo: "Neuspelo",
};

const STATUS_STYLES: Record<Quiz["status"], string> = {
  u_izradi: "bg-amber-100 text-amber-900",
  nacrt: "bg-[#f4f3ef] text-neutral-700",
  objavljen: "bg-green-100 text-green-900",
  neuspelo: "bg-red-100 text-red-900",
};

export default function QuizzesPage() {
  const router = useRouter();
  const [teacherName, setTeacherName] = useState("");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([
    "visestruki_izbor",
  ]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const refreshQuizzes = useCallback(async () => {
    const response = await fetch(`${API_URL}/quizzes`, {
      credentials: "include",
    });
    if (response.ok) {
      setQuizzes(await response.json());
    }
  }, []);

  useEffect(() => {
    async function loadPage() {
      try {
        const userResponse = await fetch(`${API_URL}/auth/me`, {
          credentials: "include",
        });

        if (userResponse.status === 401) {
          router.replace("/login");
          return;
        }
        if (!userResponse.ok) {
          throw new Error("Nije moguće proveriti prijavljenog korisnika.");
        }

        const user: User = await userResponse.json();
        if (user.role !== "nastavnik" || !user.approved) {
          setError("Ova stranica je dostupna samo odobrenim nastavnicima.");
          return;
        }
        setTeacherName(user.name);

        const [materialsResponse, quizzesResponse] = await Promise.all([
          fetch(`${API_URL}/materials`, { credentials: "include" }),
          fetch(`${API_URL}/quizzes`, { credentials: "include" }),
        ]);

        if (!materialsResponse.ok || !quizzesResponse.ok) {
          throw new Error("Nije moguće učitati podatke.");
        }

        setMaterials(await materialsResponse.json());
        setQuizzes(await quizzesResponse.json());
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

  const hasPending = quizzes.some((quiz) => quiz.status === "u_izradi");

  useEffect(() => {
    if (!hasPending) {
      return;
    }
    const intervalId = setInterval(() => {
      void refreshQuizzes();
    }, 5000);
    return () => clearInterval(intervalId);
  }, [hasPending, refreshQuizzes]);

  function toggleType(type: string) {
    setSelectedTypes((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type],
    );
  }

  async function createQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    setCreating(true);
    try {
      const response = await fetch(`${API_URL}/quizzes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          material_id: Number(formData.get("material_id")),
          name: String(formData.get("name") ?? ""),
          question_count: Number(formData.get("question_count")),
          question_types: selectedTypes,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Pokretanje pravljenja kviza nije uspelo.",
        );
      }

      const quiz: Quiz = await response.json();
      setQuizzes((current) => [quiz, ...current]);
      setSuccess(
        "Pravljenje kviza je pokrenuto. Kviz će se pojaviti kao nacrt kad bude spreman.",
      );
      form.reset();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Greška pri slanju.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function deleteFailedQuiz(quiz: Quiz) {
    if (!window.confirm(`Obrisati kviz „${quiz.name}”?`)) {
      return;
    }
    setError("");
    setSuccess("");
    setDeletingId(quiz.quiz_id);
    try {
      const response = await fetch(`${API_URL}/quizzes/${quiz.quiz_id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Brisanje nije uspelo."));
      }
      setQuizzes((current) =>
        current.filter((item) => item.quiz_id !== quiz.quiz_id),
      );
      setSuccess("Kviz je obrisan.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Brisanje nije uspelo.");
    } finally {
      setDeletingId(null);
    }
  }

  const materialName = (id: number) =>
    materials.find((material) => material.material_id === id)?.name ??
    "obrisan materijal";

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="mx-auto w-full max-w-4xl border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <AppHeader active="quizzes" />

        <div className="mb-6">
          <h1 className="text-3xl font-semibold">Moji kvizovi</h1>
          {teacherName && (
            <p className="mt-2 text-sm">Nastavnik: {teacherName}</p>
          )}
        </div>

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

        {loading && <p>Učitavanje...</p>}

        {!loading && teacherName && (
          <>
            <form
              onSubmit={createQuiz}
              className="mb-8 space-y-4 border border-[#b8a28d] bg-[#eadfd2] p-5"
            >
              <h2 className="text-xl font-semibold">Napravi novi kviz</h2>

              {materials.length === 0 ? (
                <p className="text-sm">
                  Prvo otpremi materijal na stranici{" "}
                  <Link href="/materials" className="underline">
                    Moji materijali
                  </Link>
                  .
                </p>
              ) : (
                <>
                  <label className="block text-sm font-medium">
                    Materijal
                    <select
                      name="material_id"
                      required
                      className="mt-1 block w-full border border-[#b8a28d] bg-[#f4f3ef] px-3 py-2"
                    >
                      {materials.map((material) => (
                        <option
                          key={material.material_id}
                          value={material.material_id}
                        >
                          {material.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-sm font-medium">
                    Naziv kviza
                    <input
                      name="name"
                      type="text"
                      required
                      maxLength={255}
                      className="mt-1 block w-full border border-[#b8a28d] bg-[#f4f3ef] px-3 py-2"
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Broj pitanja (1–20)
                    <input
                      name="question_count"
                      type="number"
                      min={1}
                      max={20}
                      defaultValue={5}
                      required
                      className="mt-1 block w-32 border border-[#b8a28d] bg-[#f4f3ef] px-3 py-2"
                    />
                  </label>

                  <fieldset className="text-sm">
                    <legend className="mb-2 font-medium">Tipovi pitanja</legend>
                    <div className="flex flex-wrap gap-4">
                      {Object.entries(TYPE_LABELS).map(([type, label]) => (
                        <label key={type} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedTypes.includes(type)}
                            onChange={() => toggleType(type)}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <button
                    type="submit"
                    disabled={creating || selectedTypes.length === 0}
                    className="border border-[#242424] bg-[#242424] px-4 py-2 text-sm text-white hover:bg-[#d6bfa6] hover:text-[#242424] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {creating ? "Pokretanje..." : "Napravi kviz"}
                  </button>
                </>
              )}
            </form>

            <section>
              <h2 className="mb-4 text-xl font-semibold">Kvizovi</h2>

              {quizzes.length === 0 ? (
                <p>Još nemaš kvizova.</p>
              ) : (
                <ul className="space-y-4">
                  {quizzes.map((quiz) => (
                    <li
                      key={quiz.quiz_id}
                      className="border border-[#b8a28d] bg-[#eadfd2] p-4"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                          <p className="font-semibold">{quiz.name}</p>
                          <p className="text-sm">
                            Materijal: {materialName(quiz.material_id)}
                          </p>
                          <p className="text-sm">
                            Pitanja: {quiz.question_count} · Napravljen:{" "}
                            {new Date(quiz.created_at).toLocaleString("sr-RS")}
                          </p>
                          {quiz.status === "neuspelo" && (
                            <p className="mt-1 text-sm text-red-800">
                              Model nije uspeo da napravi pitanja. Pokušaj
                              ponovo ili obriši kviz.
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <span
                            className={`cursor-default select-none px-3 py-1 text-xs font-semibold uppercase tracking-wide ${STATUS_STYLES[quiz.status]}`}
                          >
                            {STATUS_LABELS[quiz.status]}
                          </span>

                          {(quiz.status === "nacrt" ||
                            quiz.status === "objavljen") && (
                            <Link
                              href={`/quizzes/${quiz.quiz_id}`}
                              className="border border-[#242424] px-4 py-1 text-sm hover:bg-[#d6bfa6]"
                            >
                              Pregledaj
                            </Link>
                          )}

                          {quiz.status === "neuspelo" &&
                            retryingId !== quiz.quiz_id && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setError("");
                                    setSuccess("");
                                    setRetryingId(quiz.quiz_id);
                                  }}
                                  className="border border-[#242424] bg-[#242424] px-4 py-1 text-sm text-white hover:bg-[#d6bfa6] hover:text-[#242424]"
                                >
                                  Pokušaj ponovo
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteFailedQuiz(quiz)}
                                  disabled={deletingId === quiz.quiz_id}
                                  className="border border-red-800 px-4 py-1 text-sm text-red-800 hover:bg-red-800 hover:text-white disabled:opacity-60"
                                >
                                  {deletingId === quiz.quiz_id
                                    ? "Brisanje..."
                                    : "Obriši"}
                                </button>
                              </>
                            )}
                        </div>
                      </div>

                      {retryingId === quiz.quiz_id && (
                        <RetryQuizForm<Quiz>
                          quizId={quiz.quiz_id}
                          onRetried={(updated) => {
                            setQuizzes((current) =>
                              current.map((item) =>
                                item.quiz_id === updated.quiz_id ? updated : item,
                              ),
                            );
                            setRetryingId(null);
                            setSuccess(
                              "Ponovno pravljenje je pokrenuto. Kviz će se pojaviti kao nacrt kad bude spreman.",
                            );
                          }}
                          onCancel={() => setRetryingId(null)}
                        />
                      )}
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