import React from 'react';

const PADDING_MAP = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-7',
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

  const baseStyles = 'rounded-[14px] bg-[#24243B] border transition-all duration-200';
  const stateStyles = active
    ? 'card-neon-active border-[rgba(168,85,247,0.55)]'
    : 'border-[rgba(168,85,247,0.20)] shadow-[0_8px_24px_-6px_rgba(6,7,15,0.55)]';
  const interactiveStyles = isClickable
    ? 'cursor-pointer hover:border-[rgba(168,85,247,0.45)] hover:bg-[#2A2A45]'
    : '';

  const content = (
    <>
      {(title || subtitle || headerAction) && (
        <div
          className={`flex items-start justify-between gap-4 ${
            padding === 'none'
              ? 'px-6 pt-6 pb-4'
              : 'pb-4 mb-5 border-b border-[rgba(168,85,247,0.16)]'
          }`}
        >
          <div className="min-w-0">
            {title && (
              <h2 className="text-base font-semibold text-[#F3F4F6] tracking-tight truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-[#A1A1B8] mt-1 leading-relaxed">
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
            padding === 'none' ? 'px-6 pb-6 pt-4' : 'pt-4 mt-5'
          } border-t border-[rgba(168,85,247,0.16)] flex items-center justify-between gap-3`}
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
        className={`${baseStyles} ${stateStyles} ${interactiveStyles} ${PADDING_MAP[padding]} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] text-left w-full ${className}`}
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
