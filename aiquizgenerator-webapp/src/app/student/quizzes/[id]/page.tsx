import { Suspense } from "react";
import SolveQuiz from "./SolveQuiz";
import Loading from "@/components/ui/Loading";
import PageLayout from "@/components/ui/PageLayout";

export default function SolveQuizPage() {
  return (
    <Suspense
      fallback={
        <PageLayout width="md">
          <Loading text="Učitavanje kviza..." />
        </PageLayout>
      }
    >
      <SolveQuiz />
    </Suspense>
  );
}