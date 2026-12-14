"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { API_URL, readError } from "../../lib/api";
import { TYPE_LABELS } from "./QuestionEditor";

type RetryQuizFormProps<T> = {
  quizId: number;
  onRetried: (quiz: T) => void;
  onCancel: () => void;
};

export default function RetryQuizForm<T>({
  quizId,
  onRetried,
  onCancel,
}: RetryQuizFormProps<T>) {
  const [count, setCount] = useState(3);
  const [types, setTypes] = useState<string[]>(["visestruki_izbor"]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  function toggleType(type: string) {
    setTypes((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSending(true);
    try {
      const response = await fetch(`${API_URL}/quizzes/${quizId}/retry`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question_count: count, question_types: types }),
      });
      if (!response.ok) {
        throw new Error(
          await readError(response, "Ponovni pokušaj nije uspeo."),
        );
      }
      onRetried(await response.json());
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Ponovni pokušaj nije uspeo.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 space-y-3 border border-[#242424] bg-[#f4f3ef] p-4 text-sm"
    >
      <p className="font-medium">Ponovno pravljenje kviza</p>
      <p className="text-xs text-neutral-600">
        Savet: ako model nije uspeo, probaj sa manje pitanja.
      </p>

      <label className="block font-medium">
        Broj pitanja (1–20)
        <input
          type="number"
          min={1}
          max={20}
          value={count}
          onChange={(event) => setCount(Number(event.target.value))}
          required
          className="mt-1 block w-32 border border-[#b8a28d] bg-white px-3 py-2"
        />
      </label>

      <fieldset>
        <legend className="mb-1 font-medium">Tipovi pitanja</legend>
        <div className="flex flex-wrap gap-4">
          {Object.entries(TYPE_LABELS).map(([type, label]) => (
            <label key={type} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={types.includes(type)}
                onChange={() => toggleType(type)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {error && <p className="text-red-800">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={sending || types.length === 0}
          className="border border-[#242424] bg-[#242424] px-4 py-2 text-white hover:bg-[#d6bfa6] hover:text-[#242424] disabled:opacity-60"
        >
          {sending ? "Pokretanje..." : "Pokreni ponovo"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="border border-[#242424] px-4 py-2 hover:bg-[#eadfd2]"
        >
          Otkaži
        </button>
      </div>
    </form>
  );
}
