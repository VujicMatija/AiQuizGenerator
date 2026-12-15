export type QuizStatus = "u_izradi" | "nacrt" | "objavljen" | "neuspelo";

const LABELS: Record<QuizStatus, string> = {
  u_izradi: "U izradi...",
  nacrt: "Nacrt",
  objavljen: "Objavljen",
  neuspelo: "Neuspelo",
};

const STYLES: Record<QuizStatus, string> = {
  u_izradi: "bg-amber-100 text-amber-900",
  nacrt: "bg-[#f4f3ef] text-neutral-700",
  objavljen: "bg-green-100 text-green-900",
  neuspelo: "bg-red-100 text-red-900",
};

// Oznaka statusa kviza u boji.
export default function StatusBadge({ status }: { status: QuizStatus }) {
  return (
    <span
      className={`inline-block cursor-default select-none px-3 py-1 text-xs font-semibold uppercase tracking-wide ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}
