import React from 'react';
import { Loader2 } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'h-9 px-3.5 text-xs gap-1.5',
  md: 'h-10 px-5 text-sm gap-2',
  lg: 'h-11 px-6 text-sm gap-2',
};

const VARIANT_CLASSES = {
  primary: 'btn-neon-primary border border-transparent font-semibold',
  secondary:
    'bg-[#1B1C2E] text-[#F3F4F6] border border-[rgba(168,85,247,0.28)] hover:bg-[#24243B] hover:border-[rgba(168,85,247,0.5)] font-medium',
  ghost:
    'bg-transparent text-[#A1A1B8] border border-transparent hover:text-[#F3F4F6] hover:bg-[#24243B]/70 font-medium',
  danger:
    'bg-[#D946EF]/15 text-[#F3F4F6] border border-[#D946EF]/45 hover:bg-[#D946EF]/25 font-medium',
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
      className={`inline-flex items-center justify-center rounded-[10px] whitespace-nowrap shrink-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#11121F] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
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
