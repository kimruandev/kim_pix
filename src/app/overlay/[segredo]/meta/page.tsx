"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GoalBar } from "@/components/engagement/goal-bar";
import { openEventStream } from "@/lib/api/event-stream";
import type { PublicGoal, PublicGoalResponse } from "@/lib/api/types";

/** The goal bar as a browser source in OBS. Without an active goal it stays empty, but connected: the next one arrives by itself. */
export default function GoalOverlayPage() {
  const secret = decodeURIComponent(useParams<{ segredo: string }>().segredo);
  const [goal, setGoal] = useState<PublicGoal | null>(null);

  useEffect(
    () => openEventStream(`/api/v1/overlay/goal/stream?key=${encodeURIComponent(secret)}`, { goal: (data) => setGoal((JSON.parse(data) as PublicGoalResponse).goal) }),
    [secret],
  );

  return <div className="grid min-h-dvh items-center p-2">{goal && <GoalBar large goal={goal} />}</div>;
}
