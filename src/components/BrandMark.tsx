import { AlertCircle } from 'lucide-react';

export function BrandMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="6" fill="#6B1D24" />
      <path
        d="M18 27V15M18 15C15.5 15 12.5 13 11 10.5M18 15C20.5 15 23.5 13 25 10.5M18 19C15.8 18.8 13.8 17.5 12.5 15.8M18 19C20.2 18.8 22.2 17.5 23.5 15.8"
        stroke="#E5C57B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M9.5 26.5C13 24.8 15.8 24.8 18 26.5C20.2 24.8 23 24.8 26.5 26.5"
        stroke="#F6E7E9"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm bg-red-50 border border-red-200 text-red-900 rounded-md"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1 text-xs font-medium text-red-900 bg-white border border-red-200 rounded hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Try again
        </button>
      )}
    </div>
  );
}
