import React from 'react';

export function PageHeader({ title, description, kicker, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 mb-5 border-b border-white/8">
      <div className="min-w-0">
        {kicker && (
          <p className="text-xs font-medium text-[#60A5FA] mb-1">{kicker}</p>
        )}
        <h1 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[#94A3B8] mt-1 max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
}