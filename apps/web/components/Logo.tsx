"use client";
import { useSession } from "next-auth/react";
import Link from "next/link";
import LogoMark from "./LogoMark";

type LogoSize = "sm" | "md" | "lg";

interface LogoProps {
  className?: string;
  size: LogoSize;
  /** Hide the wordmark (collapsed sidebar). */
  markOnly?: boolean;
}

const sizes: Record<LogoSize, { mark: number; text: string }> = {
  sm: { mark: 22, text: "text-[17px]" },
  md: { mark: 28, text: "text-[22px]" },
  lg: { mark: 36, text: "text-[30px]" },
};

export default function Logo({ className = "", size, markOnly }: LogoProps) {
  const session = useSession();
  const href = session.status === "authenticated" ? "/dashboard" : "/";

  return (
    <Link
      href={href}
      aria-label="Braincache home"
      className={`inline-flex items-center gap-2 rounded-[8px] text-ink ${className}`}
    >
      <LogoMark size={sizes[size].mark} />
      {!markOnly && (
        <span
          className={`font-display font-semibold tracking-[-0.01em] leading-none ${sizes[size].text}`}
        >
          Braincache
        </span>
      )}
    </Link>
  );
}
