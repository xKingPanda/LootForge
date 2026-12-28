/** Symmetric etched plates. The active plate mirrors the selected slot. */
export function ArmorFigure({ slot }: { slot: string }) {
  const active = (name: string) => (slot === name ? 'lit' : undefined);
  return (
    <svg
      className="armor-figure"
      aria-hidden="true"
      viewBox="0 0 164 320"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g stroke="#524432" strokeWidth=".7">
        <circle cx="82" cy="86" r="73" />
        <circle cx="82" cy="86" r="68" strokeDasharray="1 5" />
        <path d="M82 1 159 86 82 302 5 86Z M82 0v318M2 86h160M58 308h48" />
        <ellipse cx="82" cy="298" rx="66" ry="8" />
      </g>
      <g stroke="#786c58" fill="#272725" strokeWidth="1.3">
        <path
          fill="#18191a"
          d="M43 77 82 49 122 77 138 274 115 266 94 293 74 269 54 287 24 278Z"
        />
        {[false, true].map((mirror) => (
          <g
            key={String(mirror)}
            transform={mirror ? 'translate(164 0) scale(-1 1)' : undefined}
          >
            <path d="M62 57 82 77V31L69 38Z" fill="#141516" />
            <g className={active('Pants')}>
              <path d="M51 144 82 148 74 215 44 218Z" />
              <path d="m51 158 24 13-7 26-27-10zM47 174l21 12M72 204l-15-10-15 8 3 17 12 9 13-11Z" />
              <path d="m57 201-7 8 7 12 7-12Z" fill="#17191a" />
            </g>
            <g className={active('Boots')}>
              <path d="M43 215 56 226 70 216 59 271 40 275Z" />
              <path d="m47 228 6 8 9-6-11 32zM40 268l19-3 2 21-8 6-27 1-1-7 14-10Z" />
              <path d="m35 281 17 2 8-6m-34 10 25 1 9-6" />
            </g>
            <g className={active('Chest Armor')}>
              <path d="M44 67 65 53 82 68V148L55 142 48 105Z" />
              <path d="m50 78 32 13v24l-23-8zm9 33 23 11m-25-3 25 12m-27-2 27 11" />
              <path d="m29 72 14 2 4 36-15 9-10-7Z" />
              <path d="M59 60 49 49 24 56 12 79 36 72 50 80Z" />
              <path d="m14 81 20-5 11 7-25 10zm8 14 19-6-15 15Z" />
              <path d="m28 63 19-8-10 10-14 5Z" fill="#161718" />
              <path d="m50 134 32 12v13l-36-9-8 23-1-20Z" />
            </g>
            <g className={active('Gloves')}>
              <path d="m19 105 8 10 16-4-12 40-16-5Z" />
              <path d="m18 121 11 7 9-6m-21 9 10 7 8-5m-19 7 9 6" />
              <path d="m16 147 15 5 6 12-4 5-5-6-2 12-10-4-5-12Z" />
            </g>
            <g className={active('Helm')}>
              <path d="m82 17-14 8-5 15 6 16 13 9Z" />
              <path d="m82 39-16-5 3 9 10 3 3 13Z" fill="#101112" />
              <path d="m82 21-4 14-12-4m5 14 4 11" />
            </g>
          </g>
        ))}
        <path className={active('Amulet')} d="M62 55 82 80 102 55 82 89Z" />
        <path className={active('Amulet')} d="m82 74 6 10-6 14-6-14Z" />
        <path d="m82 139 10 11-10 10-10-10Z" fill="#161718" />
        <circle className={active('Ring 1')} cx="19" cy="162" r="4" />
        <circle className={active('Ring 2')} cx="145" cy="162" r="4" />
      </g>
    </svg>
  );
}
