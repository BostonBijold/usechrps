"use client";

import { Printer } from "lucide-react";

export default function PrintButton({
  label = "Print / Save as PDF",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`inline-flex items-center justify-center gap-2 rounded-[var(--radius-button)] border border-brand bg-white px-5 py-2.5 text-sm font-semibold text-brand transition-colors hover:bg-card ${className}`}
    >
      <Printer size={16} aria-hidden="true" />
      {label}
    </button>
  );
}
