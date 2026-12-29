export function UniLogo({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#1D4ED8" />
      <path
        d="M20 9L31 14.5L20 20L9 14.5L20 9Z"
        fill="#FFFFFF"
      />
      <path
        d="M13 18.2V24.5C13 26.8 16.1 28.5 20 28.5C23.9 28.5 27 26.8 27 24.5V18.2L20 21.7L13 18.2Z"
        fill="#BFDBFE"
      />
      <path
        d="M31 14.5V22.5"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
