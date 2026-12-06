/** Decorative branch + berries, echoing the reference illustration style. */
export function Branch({ className }: { className?: string }): JSX.Element {
  return (
    <svg
      viewBox="0 0 200 170"
      className={className}
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
    >
      <path d="M10 160 C60 130 120 96 186 22" stroke="#2f5d43" strokeWidth="3" />
      <path d="M72 110 C60 92 56 74 62 58 C80 66 88 84 86 104 Z" stroke="#2f5d43" strokeWidth="2.5" />
      <path d="M118 76 C110 56 112 38 122 24 C138 36 142 56 136 72 Z" stroke="#2f5d43" strokeWidth="2.5" />
      <path d="M42 136 C28 124 20 108 20 92 C40 96 52 110 54 128 Z" stroke="#2f5d43" strokeWidth="2.5" />
      <g stroke="#ae2a69" strokeWidth="2">
        <circle cx="92" cy="118" r="13" fill="#f7a5c9" />
        <circle cx="118" cy="132" r="11" fill="#f9c9df" />
        <circle cx="70" cy="126" r="9" fill="#f9c9df" />
        <circle cx="106" cy="102" r="7" fill="#f7a5c9" />
      </g>
      <path d="M92 105 C95 101 98 99 102 99" stroke="#ae2a69" strokeWidth="2" />
    </svg>
  );
}
