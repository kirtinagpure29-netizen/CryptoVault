import React from 'react';

export function PageHeader({ title, description, kicker, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-6 border-b border-[rgba(168,85,247,0.18)]">
      <div className="min-w-0">
        {kicker && (
          <p className="text-xs font-medium text-[#06B6D4] mb-1.5">{kicker}</p>
        )}
        <h1 className="text-2xl sm:text-3xl font-bold text-[#F3F4F6] tracking-tight text-balance">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[#A1A1B8] mt-1.5 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
}
