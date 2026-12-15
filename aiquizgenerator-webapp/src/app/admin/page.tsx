"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { API_URL, readError } from "../../lib/api";
import AppHeader from "../../components/AppHeader";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import StatusBadge, { type QuizStatus } from "@/components/ui/StatusBadge";
import Card from "@/components/ui/Card";
import Loading from "@/components/ui/Loading";
import PageLayout from "@/components/ui/PageLayout";
import { useConfirm } from "@/components/ui/ConfirmDialog";

type Teacher = {
  user_id: number;
  name: string;
  email: string;
};

type AdminQuiz = {
  quiz_id: number;
  name: string;
  status: QuizStatus;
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

export default function AdminPage() {
  const router = useRouter();
  const { askConfirm, dialog } = useConfirm();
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

  async function rejectTeacher(teacher: Teacher) {
    if (
      !(await askConfirm(`Odbiti i obrisati nalog ${teacher.name}?`, {
        confirmLabel: "Odbij",
      }))
    ) {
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

  async function deleteQuiz(quiz: AdminQuiz) {
    if (
      !(await askConfirm(
        `Obrisati kviz „${quiz.name}” zajedno sa ${quiz.attempt_count} pokušaja studenata?`,
        { confirmLabel: "Obriši" },
      ))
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

  async function deleteMaterial(material: AdminMaterial) {
    if (
      !(await askConfirm(`Obrisati materijal „${material.name}”?`, {
        confirmLabel: "Obriši",
      }))
    ) {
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
    <PageLayout>
      <AppHeader active="admin" />

      <h1 className="mb-6 text-3xl font-semibold">Administracija</h1>

      {loading && <Loading />}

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
                  <Card key={teacher.user_id} row>
                    <div>
                      <p className="font-semibold">{teacher.name}</p>
                      <p className="text-sm">{teacher.email}</p>
                    </div>
                    <div className="flex gap-3">
                      <Button
                        onClick={() => approveTeacher(teacher)}
                        disabled={busyKey === `t-${teacher.user_id}`}
                      >
                        Odobri
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => rejectTeacher(teacher)}
                        disabled={busyKey === `t-${teacher.user_id}`}
                      >
                        Odbij
                      </Button>
                    </div>
                  </Card>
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
                  <Card key={quiz.quiz_id} row>
                    <div>
                      <p className="font-semibold">{quiz.name}</p>
                      <div className="my-1 flex flex-wrap items-center gap-2 text-sm">
                        <StatusBadge status={quiz.status} />
                        <span>Nastavnik: {quiz.teacher_name}</span>
                      </div>
                      <p className="text-sm">
                        Materijal: {quiz.material_name ?? "—"} · Pitanja:{" "}
                        {quiz.question_count} · Pokušaja: {quiz.attempt_count}
                      </p>
                    </div>
                    <Button
                      variant="danger"
                      onClick={() => deleteQuiz(quiz)}
                      disabled={busyKey === `q-${quiz.quiz_id}`}
                    >
                      Obriši
                    </Button>
                  </Card>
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
                  <Card key={material.material_id} row>
                    <div>
                      <p className="font-semibold">{material.name}</p>
                      <p className="text-sm">
                        Tip: {material.type} · Vlasnik: {material.owner_name}
                      </p>
                      <p className="text-sm">
                        Koristi ga kvizova: {material.quiz_count}
                      </p>
                    </div>
                    <Button
                      variant="danger"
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
                    >
                      Obriši
                    </Button>
                  </Card>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      {dialog}
    </PageLayout>
  );
}