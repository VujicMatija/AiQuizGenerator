import { Suspense } from "react";
import AttemptResult from "./AttemptResult";
import Loading from "@/components/ui/Loading";
import PageLayout from "@/components/ui/PageLayout";

export default function AttemptResultPage() {
  return (
    <Suspense
      fallback={
        <PageLayout width="md">
          <Loading text="Učitavanje rezultata..." />
        </PageLayout>
      }
    >
      <AttemptResult />
    </Suspense>
  );
}