import React from 'react';

const PADDING_MAP = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  children,
  title,
  subtitle,
  headerAction,
  footer,
  active = false,
  interactive = false,
  padding = 'md',
  className = '',
  onClick,
}) {
  const isClickable = Boolean(onClick) || interactive;

  const baseStyles = 'rounded-[10px] bg-[#131720] border transition-colors duration-150';
  const stateStyles = active
    ? 'border-[#3B82F6]/60'
    : 'border-white/8';
  const interactiveStyles = isClickable
    ? 'cursor-pointer hover:border-white/16 hover:bg-[#181D29]'
    : '';

  const content = (
    <>
      {(title || subtitle || headerAction) && (
        <div
          className={`flex items-start justify-between gap-4 ${
            padding === 'none'
              ? 'px-5 pt-5 pb-3.5'
              : 'pb-3.5 mb-4 border-b border-white/8'
          }`}
        >
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-[#F8FAFC] tracking-tight truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}

      <div>{children}</div>

      {footer && (
        <div
          className={`${
            padding === 'none' ? 'px-5 pb-5 pt-3.5' : 'pt-3.5 mt-4'
          } border-t border-white/8 flex items-center justify-between gap-3`}
        >
          {footer}
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
        className={`${baseStyles} ${stateStyles} ${interactiveStyles} ${PADDING_MAP[padding]} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] text-left w-full ${className}`}
      >
        {content}
      </div>
    );
  }

  return (
    <section
      className={`${baseStyles} ${stateStyles} ${interactiveStyles} ${PADDING_MAP[padding]} ${className}`}
    >
      {content}
    </section>
  );
}