import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  X,
} from 'lucide-react';

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#181216]/60 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-[#ddd3c3] bg-[#fcfaf7] text-[#241b20] shadow-xl`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#e8dfd1]">
          <div>
            <h2 className="heading-6 text-[#241b20]">{title}</h2>
            {subtitle && <p className="caption-2 text-[#6d5b65] mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 rounded-lg text-[#53424c] hover:bg-[#ebe3d6] hover:text-[#241b20] transition-colors duration-200 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { type: 'success' | 'error'; message: string } | null;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 4200);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;
  const isSuccess = toast.type === 'success';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg max-w-md no-print ${
        isSuccess
          ? 'bg-[#241b20] border-[#4a3a43] text-[#f8f4ee]'
          : 'bg-[#f9e6e6] border-[#d9aaaa] text-[#8c2d2d]'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#a5b084]" strokeWidth={1.75} />
      ) : (
        <AlertCircle className="w-4 h-4 shrink-0 text-[#8c2d2d]" strokeWidth={1.75} />
      )}
      <span className="body-6">{toast.message}</span>
      <button
