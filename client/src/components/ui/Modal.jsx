import React, { useEffect } from 'react';
import { X } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
};

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="fixed inset-0 bg-[#11121F]/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 w-full ${SIZE_CLASSES[size]} rounded-[16px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.35)] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.75),0_0_28px_-6px_rgba(168,85,247,0.28)] overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[rgba(168,85,247,0.18)] bg-[#24243B]/60">
          <div className="min-w-0">
            <h2
              id="modal-title"
              className="text-lg font-semibold text-[#F3F4F6] tracking-tight"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#A1A1B8] mt-1">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#A1A1B8] hover:text-[#F3F4F6] hover:bg-[#24243B] border border-transparent hover:border-[rgba(168,85,247,0.25)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 max-h-[70vh] overflow-y-auto">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-[rgba(168,85,247,0.18)] bg-[#11121F]/40 flex items-center justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
