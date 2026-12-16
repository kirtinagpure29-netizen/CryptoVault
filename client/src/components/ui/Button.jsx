import React from 'react';
import { Loader2 } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-10 px-5 text-sm gap-2',
};

const VARIANT_CLASSES = {
  primary: 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white border border-transparent font-medium',
  secondary:
    'bg-[#131720] text-[#F8FAFC] border border-white/12 hover:bg-[#181D29] hover:border-white/20 font-medium',
  ghost:
    'bg-transparent text-[#94A3B8] border border-transparent hover:text-[#F8FAFC] hover:bg-white/5 font-medium',
  danger:
    'bg-[#EF4444]/10 text-[#F87171] border border-[#EF4444]/30 hover:bg-[#EF4444]/20 font-medium',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  iconRight,
  children,
  className = '',
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-[8px] whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090B10] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current shrink-0" aria-hidden="true" />
      ) : (
        icon && <span className="shrink-0 flex items-center">{icon}</span>
      )}
      {children && <span>{children}</span>}
      {!loading && iconRight && (
        <span className="shrink-0 flex items-center">{iconRight}</span>
      )}
    </button>
  );
}