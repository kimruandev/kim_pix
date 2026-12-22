"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { recipients } from "@/lib/api/endpoints";

/** Debounced slug-availability check while the user types. */
export function useSlugCheck(slug: string, enabled = true) {
  const [debounced, setDebounced] = useState(slug);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(slug.trim().toLowerCase()), 350);
    return () => clearTimeout(t);
  }, [slug]);

  const q = useQuery({
    queryKey: ["slug-availability", debounced],
    queryFn: ({ signal }) => recipients.slugAvailability(debounced, signal),
    enabled: enabled && debounced.length >= 3,
    staleTime: 30_000,
  });

  return { ...q, checking: q.isFetching || debounced !== slug.trim().toLowerCase() };
}
