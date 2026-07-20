import React from "react";
import { cn } from "@/lib/utils";

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  /** Constrain width: default 7xl for storefront content */
  maxWidth?: "md" | "lg" | "xl" | "2xl" | "4xl" | "5xl" | "7xl" | "full";
  /** Extra vertical padding */
  padded?: boolean;
  dir?: "ltr" | "rtl";
}

const maxWidthClass: Record<NonNullable<PageShellProps["maxWidth"]>, string> = {
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
  "7xl": "max-w-7xl",
  full: "max-w-full",
};

/**
 * Shared storefront page container — keeps Header/Footer and body edges aligned.
 */
export function PageShell({
  children,
  className,
  maxWidth = "7xl",
  padded = true,
  dir,
}: PageShellProps) {
  return (
    <div
      dir={dir}
      className={cn(padded && "py-6 sm:py-12 px-3 sm:px-4", className)}
    >
      <div className={cn(maxWidthClass[maxWidth], "mx-auto w-full")}>
        {children}
      </div>
    </div>
  );
}
