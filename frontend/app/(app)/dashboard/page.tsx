"use client";

import { Suspense } from "react";
import { DayPlanner } from "@/components/activities/day-planner";
import { useSession } from "@/components/providers/session-provider";
import { PageHeader } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/spinner";

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const { user } = useSession();
  return (
    <>
      <PageHeader title={`${greeting()}, ${user.name.split(" ")[0]}`} description="What you planned, what you are doing, and what is done." />
      <Suspense fallback={<PageLoader />}>
        <DayPlanner variant="dashboard" />
      </Suspense>
    </>
  );
}
