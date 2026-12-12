"use client";

import { useState } from "react";
import type { FormEvent } from "react";

export type QuestionType = "visestruki_izbor" | "tacno_netacno" | "kratak_odgovor";

export type QuestionInput = {
  type: QuestionType;
  text: string;
  options: string[] | null;
  correct_answer: string;
  explanation: string | null;
};

export const TYPE_LABELS: Record<QuestionType, string> = {
  visestruki_izbor: "Višestruki izbor",
  tacno_netacno: "Tačno / netačno",
  kratak_odgovor: "Kratak odgovor",
};

type QuestionEditorProps = {
  initial?: QuestionInput;
  submitLabel: string;
  onSave: (data: QuestionInput) => Promise<void>;
  onCancel: () => void;
};

const inputClass =
  "mt-1 block w-full border border-[#b8a28d] bg-[#f4f3ef] px-3 py-2 text-sm";

export default function QuestionEditor({
  initial,
  submitLabel,
  onSave,
  onCancel,
}: QuestionEditorProps) {
  const [type, setType] = useState<QuestionType>(
    initial?.type ?? "visestruki_izbor",
  );
  const [text, setText] = useState(initial?.text ?? "");
  const [options, setOptions] = useState<string[]>(
    initial?.type === "visestruki_izbor" && initial.options
      ? initial.options
      : ["", "", "", ""],
  );
  const [correctIndex, setCorrectIndex] = useState(() =>
    initial?.type === "visestruki_izbor" && initial.options
      ? Math.max(initial.options.indexOf(initial.correct_answer), 0)
      : 0,
  );
  const [trueFalse, setTrueFalse] = useState(
    initial?.type === "tacno_netacno" ? initial.correct_answer : "Tačno",
  );
  const [shortAnswer, setShortAnswer] = useState(
    initial?.type === "kratak_odgovor" ? initial.correct_answer : "",
  );
  const [explanation, setExplanation] = useState(initial?.explanation ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function updateOption(index: number, value: string) {
    setOptions((current) =>
      current.map((option, i) => (i === index ? value : option)),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const base = { text, explanation: explanation.trim() || null };
    let data: QuestionInput;

    if (type === "visestruki_izbor") {
      data = {
        ...base,
        type,
        options,
        correct_answer: options[correctIndex],
      };
    } else if (type === "tacno_netacno") {
      data = {
        ...base,
        type,
        options: ["Tačno", "Netačno"],
        correct_answer: trueFalse,
      };
    } else {
      data = { ...base, type, options: null, correct_answer: shortAnswer };
    }

    setSaving(true);
    try {
      await onSave(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Čuvanje nije uspelo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 border border-[#242424] bg-[#f4f3ef] p-4"
    >
      <label className="block text-sm font-medium">
        Tip pitanja
        <select
          value={type}
          onChange={(event) => setType(event.target.value as QuestionType)}
          className={inputClass}
        >
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-medium">
        {type === "tacno_netacno" ? "Tvrdnja" : "Tekst pitanja"}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          required
          minLength={5}
          rows={2}
          className={inputClass}
        />
      </label>

      {type === "visestruki_izbor" && (
        <fieldset className="space-y-2 text-sm">
          <legend className="mb-1 font-medium">
            Ponuđeni odgovori (označi tačan)
          </legend>
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct"
                checked={correctIndex === index}
                onChange={() => setCorrectIndex(index)}
                aria-label={`Opcija ${index + 1} je tačna`}
              />
              <input
                type="text"
                value={option}
                onChange={(event) => updateOption(index, event.target.value)}
                required
                placeholder={`Opcija ${index + 1}`}
                className="block w-full border border-[#b8a28d] bg-white px-3 py-1"
              />
            </div>
          ))}
        </fieldset>
      )}

      {type === "tacno_netacno" && (
        <fieldset className="flex gap-6 text-sm">
          <legend className="mb-1 font-medium">Tačan odgovor</legend>
          {["Tačno", "Netačno"].map((value) => (
            <label key={value} className="flex items-center gap-2">
              <input
                type="radio"
                name="true-false"
                checked={trueFalse === value}
                onChange={() => setTrueFalse(value)}
              />
              {value}
            </label>
          ))}
        </fieldset>
      )}

      {type === "kratak_odgovor" && (
        <label className="block text-sm font-medium">
          Tačan odgovor
          <input
            type="text"
            value={shortAnswer}
            onChange={(event) => setShortAnswer(event.target.value)}
            required
            className={inputClass}
          />
        </label>
      )}

      <label className="block text-sm font-medium">
        Objašnjenje (opciono)
        <textarea
          value={explanation}
          onChange={(event) => setExplanation(event.target.value)}
          rows={2}
          className={inputClass}
        />
      </label>

      {error && <p className="text-sm text-red-800">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="border border-[#242424] bg-[#242424] px-4 py-2 text-sm text-white hover:bg-[#d6bfa6] hover:text-[#242424] disabled:opacity-60"
        >
          {saving ? "Čuvanje..." : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="border border-[#242424] px-4 py-2 text-sm hover:bg-[#eadfd2]"
        >
          Otkaži
        </button>
      </div>
    </form>
  );
}