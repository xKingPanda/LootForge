export function Insignia() {
  return (
    <svg
      className="insignia"
      viewBox="0 0 660 180"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="blade" x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="#936037" />
          <stop offset=".49" stopColor="#ffe6ad" />
          <stop offset=".51" stopColor="#b48351" />
          <stop offset="1" stopColor="#55331e" />
        </linearGradient>
        <linearGradient id="wing">
          <stop stopColor="#c09256" stopOpacity="0" />
          <stop offset="1" stopColor="#c09256" />
        </linearGradient>
      </defs>
      <g stroke="#ce9c5d">
        <circle cx="330" cy="88" r="63" opacity=".45" />
        <circle cx="330" cy="88" r="58" opacity=".25" />
        <circle
          cx="330"
          cy="88"
          r="70"
          strokeDasharray="1 6.33"
          strokeWidth="4"
          opacity=".55"
        />
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(660) scale(-1 1)' : ''}>
            <path
              stroke="url(#wing)"
              d="M0 87H235L260 62 287 88 260 114 235 87M75 94H228L259 125 297 87M105 80H227L260 47 295 82M174 87L207 54 241 87 207 120Z"
            />
            <path
              fill="#d7a366"
              d="M253 88l7-10 7 10-7 10zM200 87l7-4 7 4-7 4z"
            />
            <path
              fill="#271d16"
              d="M330 70L292 54 284 39 283 65 300 76 294 96 323 128 330 144Z"
            />
            <path d="M293 59L330 80 302 73 299 94 322 120M311 84L318 104" />
          </g>
        ))}
        <path
          fill="url(#blade)"
          d="M330 4L340 22 335 32 335 66 354 57 348 71 338 79 338 132 330 173 322 132 322 79 312 71 306 57 325 66 325 32 320 22Z"
        />
        <path
          fill="#502413"
          stroke="#ffda97"
          d="M330 59L340 74 330 90 320 74Z"
        />
        <path stroke="#fff3c7" d="M330 66V81M330 97V154" />
      </g>
    </svg>
  );
}
