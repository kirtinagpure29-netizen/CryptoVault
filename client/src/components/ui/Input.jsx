import React from 'react';

export function Input({
  label,
  helperText,
  error,
  leftIcon,
  id,
  className = '',
  ...props
}) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-[#F3F4F6] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span
            className="absolute left-3.5 text-[#A1A1B8] pointer-events-none flex items-center"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full h-10 rounded-[10px] bg-[#1B1C2E] text-sm text-[#F3F4F6] placeholder-[#A1A1B8]/60 border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#A855F7]/40 focus:border-[#A855F7] ${
            error
              ? 'border-[#D946EF] focus:ring-[#D946EF]/40 focus:border-[#D946EF]'
              : 'border-[rgba(168,85,247,0.22)] hover:border-[rgba(168,85,247,0.38)]'
          } ${leftIcon ? 'pl-10 pr-3.5' : 'px-3.5'} ${className}`}
          {...props}
        />
      </div>
      {error && <p className="mt-1.5 text-xs text-[#D946EF]">{error}</p>}
      {!error && helperText && (
        <p className="mt-1.5 text-xs text-[#A1A1B8]">{helperText}</p>
      )}
    </div>
  );
}

export function Select({
  label,
  options,
  helperText,
  id,
  className = '',
  ...props
}) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-medium text-[#F3F4F6] mb-1.5"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full h-10 rounded-[10px] bg-[#1B1C2E] text-sm text-[#F3F4F6] px-3.5 border border-[rgba(168,85,247,0.22)] hover:border-[rgba(168,85,247,0.38)] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#A855F7]/40 focus:border-[#A855F7] cursor-pointer ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            className="bg-[#1B1C2E] text-[#F3F4F6]"
          >
            {opt.label}
          </option>
        ))}
      </select>
      {helperText && <p className="mt-1.5 text-xs text-[#A1A1B8]">{helperText}</p>}
    </div>
  );
}

export function Textarea({
  label,
  helperText,
  error,
  id,
  className = '',
  rows = 3,
  ...props
}) {
  const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-xs font-medium text-[#F3F4F6] mb-1.5"
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        className={`w-full rounded-[10px] bg-[#1B1C2E] text-sm text-[#F3F4F6] placeholder-[#A1A1B8]/60 p-3.5 border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#A855F7]/40 focus:border-[#A855F7] ${
          error
            ? 'border-[#D946EF] focus:ring-[#D946EF]/40 focus:border-[#D946EF]'
            : 'border-[rgba(168,85,247,0.22)] hover:border-[rgba(168,85,247,0.38)]'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-[#D946EF]">{error}</p>}
      {!error && helperText && (
        <p className="mt-1.5 text-xs text-[#A1A1B8]">{helperText}</p>
      )}
    </div>
  );
}
