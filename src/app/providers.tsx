"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { SessionWatcher } from "@/components/auth/session-watcher";
import { StepUpProvider } from "@/components/auth/step-up-provider";
import { TestModeBanner } from "@/components/site/test-mode-banner";
import { isApiError } from "@/lib/api/client";
import { ContentProvider } from "@/lib/texts/provider";
import type { Content } from "@/lib/texts/t";

export function Providers({ content, children }: { content?: Content | null; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: (count, e) => !(isApiError(e) && e.status < 500) && count < 2,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <ContentProvider initial={content}>
        <SessionWatcher />
        <TestModeBanner />
        <StepUpProvider>{children}</StepUpProvider>
      </ContentProvider>
      <Toaster
        theme="dark"
        position="top-center"
        toastOptions={{ classNames: { toast: "!bg-ink-850 !border-white/10 !text-ink-100 !rounded-xl" } }}
      />
    </QueryClientProvider>
  );
}
