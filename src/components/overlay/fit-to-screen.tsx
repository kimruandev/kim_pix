"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const SMALLEST = 7;

/** Text sized by the OBS source (or by `className`), made smaller only when a long message would not fit in the `data-screen` around it. */
export function FitToScreen({ children, className = "text-[length:min(4.5vw,6dvh)]" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  // After every render: the video opens under way and takes part of the space.
  useLayoutEffect(() => {
    const el = ref.current!;
    const fit = () => {
      el.style.fontSize = "";
      const screen = el.closest("[data-screen]")!;
      const { paddingTop, paddingBottom } = getComputedStyle(screen);
      const room = screen.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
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
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
