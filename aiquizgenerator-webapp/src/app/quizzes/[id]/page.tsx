import { Suspense } from "react";
import QuizDetail from "./QuizDetail";

export default function QuizDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424]">
          <p className="mx-auto max-w-4xl">Učitavanje kviza...</p>
        </main>
      }
    >
      <QuizDetail />
    </Suspense>
  );
}