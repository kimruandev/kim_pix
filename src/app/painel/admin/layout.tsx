"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useMe } from "@/lib/api/queries";

/** Only hides the screens: the backend checks the ADMIN role on every call. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: me } = useMe();
  const denied = !!me && me.role !== "ADMIN";
  useEffect(() => {
    if (denied) router.replace("/painel");
  }, [denied, router]);
  return me?.role === "ADMIN" ? children : null;
}
