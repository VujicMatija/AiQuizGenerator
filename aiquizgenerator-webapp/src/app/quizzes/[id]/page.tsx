import { Suspense } from "react";
import QuizDetail from "./QuizDetail";
import Loading from "@/components/ui/Loading";
import PageLayout from "@/components/ui/PageLayout";

export default function QuizDetailPage() {
  return (
    <Suspense
      fallback={
        <PageLayout>
          <Loading text="Učitavanje kviza..." />
        </PageLayout>
      }
    >
      <QuizDetail />
    </Suspense>
  );
}