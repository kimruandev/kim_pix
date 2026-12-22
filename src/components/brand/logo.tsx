"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <defs>
        <linearGradient id="kp-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7ff7e3" />
          <stop offset="0.55" stopColor="#14d9bb" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <rect x="4.5" y="4.5" width="23" height="23" rx="7" transform="rotate(45 16 16)" fill="url(#kp-g)" />
      <path d="M12.5 10.5v11M12.5 16l6-5.5M12.5 16l6 5.5" stroke="#07080d" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  const t = useT();
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label={t("components.brand.logo.kimpix-inicio")}>
      <LogoMark className="transition-transform duration-500 group-hover:rotate-90" />
      <span className="font-display text-2xl font-extrabold tracking-tight text-white">
        {t.rich("components.brand.logo.kim-pix", { span: (c) => <span className="text-gradient">{c}</span> })}
      </span>
    </Link>
  );
}
