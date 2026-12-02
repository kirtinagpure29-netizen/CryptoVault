import React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingState({
  variant = 'spinner',
  rows = 4,
  label = 'Loading telemetry...',
}) {
  if (variant === 'cards') {
    return (
      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
        aria-busy="true"
      >
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-[14px] bg-[#24243B] border border-[rgba(168,85,247,0.18)] p-5 space-y-3"
          >
            <div className="h-3 w-24 rounded bg-[#1B1C2E] animate-pulse" />
            <div className="h-7 w-28 rounded bg-[#1B1C2E] animate-pulse" />
            <div className="h-3 w-36 rounded bg-[#1B1C2E] animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div className="space-y-2.5 py-2" aria-busy="true">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="h-11 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.12)] px-4 flex items-center justify-between gap-4"
          >
            <div className="h-3 w-28 rounded bg-[#24243B] animate-pulse" />
            <div className="h-3 w-48 rounded bg-[#24243B] animate-pulse hidden sm:block" />
            <div className="h-3 w-20 rounded bg-[#24243B] animate-pulse" />
            <div className="h-3 w-16 rounded bg-[#24243B] animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="flex flex-col items-center justify-center py-12 px-4 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="w-11 h-11 rounded-[12px] bg-[#24243B] border border-[rgba(168,85,247,0.3)] shadow-[0_0_20px_-4px_rgba(168,85,247,0.35)] flex items-center justify-center mb-3">
        <Loader2 className="w-5 h-5 text-[#A855F7] animate-spin" />
      </div>
      <p className="text-sm font-medium text-[#F3F4F6]">{label}</p>
      <p className="text-xs text-[#A1A1B8] mt-1">
        Verifying encrypted workspace session
      </p>
    </div>
  );
}
