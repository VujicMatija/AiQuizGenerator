import { Suspense } from "react";
import SolveQuiz from "./SolveQuiz";

export default function SolveQuizPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
          <p className="mx-auto max-w-3xl">Učitavanje kviza...</p>
        </main>
      }
    >
      <SolveQuiz />
    </Suspense>
  );
}