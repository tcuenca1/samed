export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className="brand-mark"
    >
      <defs>
        <linearGradient id="samed-mark-grad" x1="64" y1="32" x2="448" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E5A8A" />
          <stop offset="100%" stopColor="#0B3B5E" />
        </linearGradient>
      </defs>
      <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#samed-mark-grad)" />
      <path
        d="M256 96L388 144V248C388 334 331 398 256 424C181 398 124 334 124 248V144L256 96Z"
        fill="#FFFFFF"
        fillOpacity="0.14"
        stroke="#FFFFFF"
        strokeOpacity="0.32"
        strokeWidth="10"
      />
      <rect x="226" y="168" width="60" height="176" rx="16" fill="#FFFFFF" />
      <rect x="168" y="226" width="176" height="60" rx="16" fill="#FFFFFF" />
      <circle cx="352" cy="352" r="44" fill="#14B8A6" stroke="#0B3B5E" strokeWidth="12" />
      <path
        d="M335 352L347 364L371 339"
        stroke="#FFFFFF"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
