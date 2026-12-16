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
          className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span
            className="absolute left-3 text-[#64748B] pointer-events-none flex items-center"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full h-9 rounded-[8px] bg-[#0B0E14] text-sm text-[#F8FAFC] placeholder-[#64748B] border transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6] ${
            error
              ? 'border-[#EF4444] focus:ring-[#EF4444]/30 focus:border-[#EF4444]'
              : 'border-white/12 hover:border-white/20'
          } ${leftIcon ? 'pl-9 pr-3' : 'px-3'} ${className}`}
          {...props}
        />
      </div>
      {error && <p className="mt-1.5 text-xs text-[#F87171]">{error}</p>}
      {!error && helperText && (
        <p className="mt-1.5 text-xs text-[#64748B]">{helperText}</p>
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
          className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full h-9 rounded-[8px] bg-[#0B0E14] text-sm text-[#F8FAFC] px-3 border border-white/12 hover:border-white/20 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6] cursor-pointer ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            className="bg-[#0E1117] text-[#F8FAFC]"
          >
            {opt.label}
          </option>
        ))}
      </select>
      {helperText && <p className="mt-1.5 text-xs text-[#64748B]">{helperText}</p>}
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
          className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        className={`w-full rounded-[8px] bg-[#0B0E14] text-sm text-[#F8FAFC] placeholder-[#64748B] p-3 border transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6] ${
          error
            ? 'border-[#EF4444] focus:ring-[#EF4444]/30 focus:border-[#EF4444]'
            : 'border-white/12 hover:border-white/20'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-[#F87171]">{error}</p>}
      {!error && helperText && (
        <p className="mt-1.5 text-xs text-[#64748B]">{helperText}</p>
      )}
    </div>
  );
}