"use client";

import { AnimatePresence, motion } from "motion/react";
import { Volume2 } from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AlertCard } from "@/components/donation/alert-card";
import { FitToScreen } from "@/components/overlay/fit-to-screen";
import { startOverlay, type OverlayView } from "@/components/overlay/overlay-player";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

export default function OverlayPage() {
  return (
    <Suspense fallback={null}>
      <Overlay />
    </Suspense>
  );
}

function Overlay() {
  const t = useT();
  const secret = decodeURIComponent(useParams<{ segredo: string }>().segredo);
  const preview = useSearchParams().get("preview") === "1";
  const [view, setView] = useState<OverlayView>({ connected: false, alert: null, soundBlocked: false, video: false });
  const [clicked, setClicked] = useState(false);

  useEffect(() => startOverlay(secret, setView), [secret]);

  const alert = view.alert;
  return (
    <div data-screen className="grid h-dvh place-items-center p-6" onClick={() => setClicked(true)}>
      <AnimatePresence mode="wait">
        {alert && (
          <motion.div
            key={alert.id}
            initial={{ opacity: 0, scale: 0.8, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.2 } }}
            transition={{ type: "spring", bounce: 0.4 }}
            className="w-full"
          >
            <FitToScreen>
              {alert.youtube && view.video && (
                // YouTube refuses to play without a referrer (error 153). This one only sends the site's address, never the secret.
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(alert.youtube.videoId)}?autoplay=1&start=${alert.youtube.startSeconds}&end=${alert.youtube.startSeconds + alert.youtube.playSeconds}&controls=0`}
                  title={alert.youtube.title}
                  allow="autoplay"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="mx-auto mb-4 aspect-video h-[50dvh] max-w-full rounded-2xl"
                />
              )}
              <AlertCard name={alert.donorName} amount={alert.amount} message={alert.message} appearance={alert.appearance} />
            </FitToScreen>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Only in the dashboard preview: on stream nothing but the alert may appear. */}
      {preview && (
        <div className="fixed inset-x-3 top-3 flex justify-between gap-2 text-xs font-semibold text-white">
          <span className={cn("rounded-full px-2.5 py-1", view.connected ? "bg-emerald-700" : "bg-ink-700")}>
            {view.connected ? t("overlay.segredo.conectado") : t("overlay.segredo.conectando")}
          </span>
          {(!clicked || view.soundBlocked) && (
            <span className="flex cursor-pointer items-center gap-1.5 rounded-full bg-amber-700 px-2.5 py-1">
              <Volume2 className="size-3.5" />{" "}{t("overlay.segredo.clique-para-ativar-o-som")}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
