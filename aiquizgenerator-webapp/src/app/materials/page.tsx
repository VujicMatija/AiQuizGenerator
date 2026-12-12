"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

const API_URL = "http://localhost:8000";

type User = {
  name: string;
  role: "student" | "nastavnik" | "administrator";
  approved: boolean;
};

type Material = {
  material_id: number;
  name: string;
  type: string;
  uploaded_at: string;
};

export default function MaterialsPage() {
  const router = useRouter();
  const [teacherName, setTeacherName] = useState("");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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

        const materialsResponse = await fetch(`${API_URL}/materials`, {
          credentials: "include",
        });

        if (!materialsResponse.ok) {
          throw new Error("Nije moguće učitati materijale.");
        }

        setMaterials(await materialsResponse.json());
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Došlo je do greške pri učitavanju.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadPage();
  }, [router]);

  async function uploadMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      setError("Izaberi PDF ili Markdown fajl.");
      return;
    }

    setUploading(true);

    try {
      const response = await fetch(`${API_URL}/materials`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.detail ?? "Otpremanje materijala nije uspelo.");
      }

      const material: Material = await response.json();
      setMaterials((current) => [material, ...current]);
      setSuccess("Materijal je uspešno otpremljen i obrađen.");
      form.reset();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Došlo je do greške pri otpremanju.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function deleteMaterial(material: Material) {
    const confirmed = window.confirm(
      `Da li sigurno želiš da obrišeš materijal „${material.name}“?`,
    );

    if (!confirmed) {
      return;
    }

    setError("");
    setSuccess("");
    setDeletingId(material.material_id);

    try {
      const response = await fetch(
        `${API_URL}/materials/${material.material_id}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.detail ?? "Brisanje materijala nije uspelo.");
      }

      setMaterials((current) =>
        current.filter((item) => item.material_id !== material.material_id),
      );
      setSuccess("Materijal je obrisan.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Došlo je do greške pri brisanju.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function logout() {
    try {
      const response = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Odjava nije uspela.");
      }

      router.replace("/login");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Greška pri odjavi.",
      );
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
      <section className="mx-auto w-full max-w-4xl border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-sm uppercase tracking-[0.12em] text-neutral-600">
              AI Quiz Generator
            </p>
            <h1 className="text-3xl font-semibold">Moji materijali</h1>
            {teacherName && (
              <p className="mt-2 text-sm">Nastavnik: {teacherName}</p>
            )}
          </div>

          {teacherName && (
            <button
              type="button"
              onClick={logout}
              className="border border-[#242424] px-4 py-2 text-sm hover:bg-[#eadfd2]"
            >
              Odjavi se
            </button>
          )}
        </header>

        <Link href="/" className="mb-6 inline-block text-sm underline">
          Nazad na početnu
        </Link>

         <Link href="/quizzes" className="mb-6 ml-4 inline-block text-sm underline">
          Moji kvizovi
        </Link>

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

        {loading && <p>Učitavanje materijala...</p>}

        {!loading && teacherName && (
          <>
            <form
              onSubmit={uploadMaterial}
              className="mb-8 space-y-4 border border-[#b8a28d] bg-[#eadfd2] p-5"
            >
              <h2 className="text-xl font-semibold">Dodaj materijal</h2>
              <p className="text-sm">
                Podržani formati su PDF i Markdown. Maksimalna veličina je 10 MB.
              </p>

              <input
                type="file"
                name="file"
                accept=".pdf,.md"
                required
                className="block w-full cursor-pointer border border-[#b8a28d] bg-[#f4f3ef] text-sm text-[#242424] file:mr-4 file:cursor-pointer file:border-0 file:bg-[#242424] file:px-5 file:py-3 file:text-sm file:font-medium file:text-white hover:file:bg-[#4a4038] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#242424]"
              />

              <button
                type="submit"
                disabled={uploading}
                className="border border-[#242424] bg-[#242424] px-4 py-2 text-sm text-white hover:bg-[#d6bfa6] hover:text-[#242424] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploading ? "Otpremanje i obrada..." : "Otpremi materijal"}
              </button>
            </form>

            <section>
              <h2 className="mb-4 text-xl font-semibold">Sačuvani materijali</h2>

              {materials.length === 0 ? (
                <p>Još nemaš materijala.</p>
              ) : (
                <ul className="space-y-4">
                  {materials.map((material) => (
                    <li
                      key={material.material_id}
                      className="flex flex-col justify-between gap-4 border border-[#b8a28d] bg-[#eadfd2] p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-semibold">{material.name}</p>
                        <p className="text-sm">Tip: {material.type}</p>
                        <p className="text-sm">
                          Otpremljen:{" "}
                          {new Date(material.uploaded_at).toLocaleString("sr-RS")}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => deleteMaterial(material)}
                        disabled={deletingId === material.material_id}
                        className="border border-red-800 px-4 py-2 text-sm text-red-800 hover:bg-red-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {deletingId === material.material_id
                          ? "Brisanje..."
                          : "Obriši"}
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