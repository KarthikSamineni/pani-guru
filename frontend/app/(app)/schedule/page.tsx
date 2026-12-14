import { Suspense } from "react";
import type { Metadata } from "next";
import { DayPlanner } from "@/components/activities/day-planner";
import { PageHeader } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/spinner";

export const metadata: Metadata = { title: "Daily Schedule" };

export default function SchedulePage() {
  return (
    <>
      <PageHeader title="Daily Schedule" description="Your day as a timeline. Changes here apply to the selected day only." />
      <Suspense fallback={<PageLoader />}>
        <DayPlanner variant="schedule" />
      </Suspense>
    </>
  );
}
