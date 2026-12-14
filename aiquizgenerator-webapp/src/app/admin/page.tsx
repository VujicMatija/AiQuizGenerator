"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { API_URL, readError } from "../../lib/api";
import AppHeader from "../../components/AppHeader";

type Teacher = {
  user_id: number;
  name: string;
  email: string;
};

type AdminQuiz = {
  quiz_id: number;
  name: string;
  status: string;
  teacher_name: string;
  material_name: string | null;
  question_count: number;
  attempt_count: number;
  created_at: string;
};

type AdminMaterial = {
  material_id: number;
  name: string;
  type: string;
  owner_name: string;
  quiz_count: number;
  uploaded_at: string;
};

const STATUS_LABELS: Record<string, string> = {
  u_izradi: "U izradi",
  nacrt: "Nacrt",
  objavljen: "Objavljen",
  neuspelo: "Neuspelo",
};

const cardClass =
  "flex flex-col justify-between gap-3 border border-[#b8a28d] bg-[#eadfd2] p-4 sm:flex-row sm:items-center";
const darkButton =
  "border border-[#242424] bg-[#242424] px-4 py-2 text-sm text-white hover:bg-[#d6bfa6] hover:text-[#242424] disabled:opacity-60";
const dangerButton =
  "border border-red-800 px-4 py-2 text-sm text-red-800 hover:bg-red-800 hover:text-white disabled:opacity-60";

export default function AdminPage() {
  const router = useRouter();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [quizzes, setQuizzes] = useState<AdminQuiz[]>([]);
  const [materials, setMaterials] = useState<AdminMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadPage() {
      setError("");
      try {
        const [teachersResponse, quizzesResponse, materialsResponse] =
          await Promise.all([
            fetch(`${API_URL}/admin/teachers/pending`, { credentials: "include" }),
            fetch(`${API_URL}/admin/quizzes`, { credentials: "include" }),
            fetch(`${API_URL}/admin/materials`, { credentials: "include" }),
          ]);

        if (teachersResponse.status === 401) {
          router.replace("/login");
          return;
        }
        for (const response of [teachersResponse, quizzesResponse, materialsResponse]) {
          if (!response.ok) {
            throw new Error(await readError(response, "Učitavanje nije uspelo."));
          }
        }

        setTeachers(await teachersResponse.json());
        setQuizzes(await quizzesResponse.json());
        setMaterials(await materialsResponse.json());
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

  async function runAction(
    key: string,
    url: string,
    method: "PATCH" | "DELETE",
    successMessage: string,
    onSuccess: () => void,
  ) {
    setError("");
    setSuccess("");
    setBusyKey(key);
    try {
      const response = await fetch(url, { method, credentials: "include" });
      if (!response.ok) {
        throw new Error(await readError(response, "Radnja nije uspela."));
      }
      onSuccess();
      setSuccess(successMessage);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Radnja nije uspela.");
    } finally {
      setBusyKey("");
    }
  }

  function approveTeacher(teacher: Teacher) {
    void runAction(
      `t-${teacher.user_id}`,
      `${API_URL}/admin/teachers/${teacher.user_id}/approve`,
      "PATCH",
      `Nastavnik ${teacher.name} je odobren.`,
      () => setTeachers((c) => c.filter((t) => t.user_id !== teacher.user_id)),
    );
  }

  function rejectTeacher(teacher: Teacher) {
    if (!window.confirm(`Odbiti i obrisati nalog ${teacher.name}?`)) {
      return;
    }
    void runAction(
      `t-${teacher.user_id}`,
      `${API_URL}/admin/teachers/${teacher.user_id}`,
      "DELETE",
      `Zahtev nastavnika ${teacher.name} je odbijen.`,
      () => setTeachers((c) => c.filter((t) => t.user_id !== teacher.user_id)),
    );
  }

  function deleteQuiz(quiz: AdminQuiz) {
    if (
      !window.confirm(
        `Obrisati kviz „${quiz.name}” zajedno sa ${quiz.attempt_count} pokušaja studenata?`,
      )
    ) {
      return;
    }
    void runAction(
      `q-${quiz.quiz_id}`,
      `${API_URL}/admin/quizzes/${quiz.quiz_id}`,
      "DELETE",
      "Kviz je obrisan.",
      () => {
        setQuizzes((c) => c.filter((q) => q.quiz_id !== quiz.quiz_id));
        setMaterials((c) =>
          c.map((m) =>
            m.name === quiz.material_name
              ? { ...m, quiz_count: Math.max(m.quiz_count - 1, 0) }
              : m,
          ),
        );
      },
    );
  }

  function deleteMaterial(material: AdminMaterial) {
    if (!window.confirm(`Obrisati materijal „${material.name}”?`)) {
      return;
    }
    void runAction(
      `m-${material.material_id}`,
      `${API_URL}/admin/materials/${material.material_id}`,
      "DELETE",
      "Materijal je obrisan.",
      () =>
        setMaterials((c) =>
          c.filter((m) => m.material_id !== material.material_id),
        ),
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="mx-auto w-full max-w-4xl border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <AppHeader active="admin" />

        <h1 className="mb-6 text-3xl font-semibold">Administracija</h1>

        {loading && <p>Učitavanje...</p>}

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

        {!loading && (
          <>
            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold">
                Nastavnici na čekanju ({teachers.length})
              </h2>
              {teachers.length === 0 ? (
                <p className="text-sm">Nema nastavnika koji čekaju odobrenje.</p>
              ) : (
                <ul className="space-y-3">
                  {teachers.map((teacher) => (
                    <li key={teacher.user_id} className={cardClass}>
                      <div>
                        <p className="font-semibold">{teacher.name}</p>
                        <p className="text-sm">{teacher.email}</p>
                      </div>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => approveTeacher(teacher)}
                          disabled={busyKey === `t-${teacher.user_id}`}
                          className={darkButton}
                        >
                          Odobri
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectTeacher(teacher)}
                          disabled={busyKey === `t-${teacher.user_id}`}
                          className={dangerButton}
                        >
                          Odbij
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold">
                Svi kvizovi ({quizzes.length})
              </h2>
              {quizzes.length === 0 ? (
                <p className="text-sm">Nema kvizova.</p>
              ) : (
                <ul className="space-y-3">
                  {quizzes.map((quiz) => (
                    <li key={quiz.quiz_id} className={cardClass}>
                      <div>
                        <p className="font-semibold">{quiz.name}</p>
                        <p className="text-sm">
                          {STATUS_LABELS[quiz.status] ?? quiz.status} · Nastavnik:{" "}
                          {quiz.teacher_name}
                        </p>
                        <p className="text-sm">
                          Materijal: {quiz.material_name ?? "—"} · Pitanja:{" "}
                          {quiz.question_count} · Pokušaja: {quiz.attempt_count}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteQuiz(quiz)}
                        disabled={busyKey === `q-${quiz.quiz_id}`}
                        className={dangerButton}
                      >
                        Obriši
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className="mb-4 text-xl font-semibold">
                Svi materijali ({materials.length})
              </h2>
              {materials.length === 0 ? (
                <p className="text-sm">Nema materijala.</p>
              ) : (
                <ul className="space-y-3">
                  {materials.map((material) => (
                    <li key={material.material_id} className={cardClass}>
                      <div>
                        <p className="font-semibold">{material.name}</p>
                        <p className="text-sm">
                          Tip: {material.type} · Vlasnik: {material.owner_name}
                        </p>
                        <p className="text-sm">
                          Koristi ga kvizova: {material.quiz_count}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteMaterial(material)}
                        disabled={
                          busyKey === `m-${material.material_id}` ||
                          material.quiz_count > 0
                        }
                        title={
                          material.quiz_count > 0
                            ? "Prvo obriši kvizove koji koriste ovaj materijal."
                            : undefined
                        }
                        className={dangerButton}
                      >
                        Obriši
                      </button>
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