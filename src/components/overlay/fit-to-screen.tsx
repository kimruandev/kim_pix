"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const SMALLEST = 10;

/** Text sized by the OBS source, and made smaller only when a long message would not fit in it. */
export function FitToScreen({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // After every render: the video opens under way and takes part of the space.
  useLayoutEffect(() => {
    const el = ref.current!;
    const fit = () => {
      el.style.fontSize = "";
      const page = getComputedStyle(el.closest("[data-screen]")!);
      const room = window.innerHeight - parseFloat(page.paddingTop) - parseFloat(page.paddingBottom);
      let size = parseFloat(getComputedStyle(el).fontSize);
      // offsetHeight ignores the entrance animation's scale.
      while (el.offsetHeight > room && size > SMALLEST) el.style.fontSize = `${(size *= 0.94)}px`;
    };
    fit();
    void document.fonts?.ready.then(() => el.isConnected && fit()); // the first alert is what loads the fonts
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });

  return (
    <div ref={ref} className="text-[length:min(4.5vw,6dvh)]">
      {children}
    </div>
  );
}
