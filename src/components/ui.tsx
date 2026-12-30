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
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-2 opacity-75 hover:opacity-100 cursor-pointer"
      >
        <X className="w-4 h-4" strokeWidth={1.75} />
      </button>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] px-6 py-12 text-center">
      <h3 className="title-2 text-[#241b20]">{title}</h3>
      <p className="body-6 text-[#6d5b65] max-w-md mx-auto mt-2">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 rounded-lg bg-[#45343e] text-[#fcfaf7] button-sm hover:bg-[#35272f] active:scale-[0.98] transition-all duration-200 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden" aria-busy="true">
      <div className="h-11 bg-[#ebe3d6]" />
      <div className="divide-y divide-[#e8dfd1]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-12 px-4 flex items-center gap-4 animate-pulse">
            <div className="h-3.5 w-24 rounded bg-[#e8dfd1]" />
            <div className="h-3.5 w-44 rounded bg-[#e8dfd1]" />
            <div className="h-3.5 w-20 rounded bg-[#e8dfd1] ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatusLabel({
  tone,
  label,
}: {
  tone: 'olive' | 'burnt' | 'amber' | 'danger' | 'neutral' | 'aubergine';
  label: string;
}) {
  const colorMap: Record<typeof tone, string> = {
    olive: 'text-[#4a5038]',
    burnt: 'text-[#8f4323]',
    amber: 'text-[#86520e]',
    danger: 'text-[#8c2d2d]',
    neutral: 'text-[#53424c]',
    aubergine: 'text-[#45343e]',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 caption-3 whitespace-nowrap ${colorMap[tone]}`}>
      {tone === 'amber' && <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />}
      {tone === 'danger' && <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />}
      {tone === 'olive' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />}
      <span>{label}</span>
    </span>
  );
}

export function RevealBlock({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal-block ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function PrimaryButton({
  children,
  className = '',
  variant = 'primary',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'accent' | 'secondary' | 'danger' | 'ghost';
}) {
  const styles = {
    primary: 'bg-[#45343e] text-[#fcfaf7] hover:bg-[#35272f] border border-transparent',
    accent: 'bg-[#a4512d] text-[#fcfaf7] hover:bg-[#8f4323] border border-transparent',
    secondary: 'bg-[#fcfaf7] text-[#241b20] border border-[#c8bba6] hover:bg-[#ebe3d6]',
    danger: 'bg-[#f9e6e6] text-[#8c2d2d] border border-[#d9aaaa] hover:bg-[#f2d2d2]',
    ghost: 'bg-transparent text-[#45343e] hover:bg-[#ebe3d6] border border-transparent',
  }[variant];

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg button-sm whitespace-nowrap shrink-0 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export const inputClass =
  'w-full px-3 py-2 rounded-lg border border-[#c8bba6] bg-[#fcfaf7] text-[#241b20] body-6 placeholder:text-[#86757f] focus:border-[#a4512d] focus:outline-none transition-colors duration-200';
export const labelClass = 'block caption-1 text-[#45343e] mb-1.5';
