const ivory = '#ffe7b6';
const brass = '#bc9056';
const shade = '#302621';
const steel = '#665440';
const black = '#131517';

function Jewel({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} strokeWidth="1">
      <path d="M0-5 4 0 0 5-4 0Z" fill="#195155" stroke={ivory} />
      <path d="M0-4 0 2-3 0Z" fill="#87e4d6" stroke="none" />
      <path d="M0-4 3 0 0-1Z" fill="#e8fff3" stroke="none" />
    </g>
  );
}

function Equipment({ slot }: { slot: string }) {
  if (slot === 'Seal')
    return (
      <>
        <path
          d="M24 2 29 8 37 7 38 15 45 21 41 28 42 36 33 38 28 45 20 43 13 44 10 36 4 31 7 24 3 16 12 12 16 5Z"
          fill={steel}
        />
        <circle cx="24" cy="24" r="16" stroke={ivory} fill={shade} />
        <path
          d="M24 8 30 18 40 24 30 30 24 40 18 30 8 24 18 18Z"
          fill={black}
        />
        <path
          d="M14 14 24 18 34 14 30 24 34 34 24 30 14 34 18 24Z"
          fill={brass}
          stroke={ivory}
        />
        <Jewel x={24} y={24} scale={1.55} />
      </>
    );
  if (slot === 'Helm')
    return (
      <>
        <path d="M8 20Q9 7 24 5Q39 7 40 20L39 36 28 43H20L9 36Z" />
        <path
          d="M10 19Q11 9 22 7L19 21ZM11 26 20 30 20 40 13 34Z"
          fill={steel}
          stroke="none"
        />
        <path
          d="M7 17 23 22 41 17 39 25 28 28 26 42 22 42 20 28 9 25Z"
          fill={black}
        />
        <path d="M24 2 29 10 26 20 24 24 22 20 19 10Z" fill="#886337" />
        <path
          d="M8 17 24 22 40 17M24 4V16M10 28 11 35 19 40M33 12 36 16"
          stroke={ivory}
          fill="none"
        />
        <path d="M14 29 15 34M18 31 18 36M34 29 33 34M30 31 30 36" />
        <Jewel x={24} y={21} scale={0.8} />
      </>
    );
  if (slot === 'Chest Armor')
    return (
      <>
        <path d="M13 7 19 6 24 12 29 6 35 7 43 16 36 20 34 34 36 39 24 44 12 39 14 34 12 20 5 16Z" />
        <path
          d="M12 14 24 19V32L14 27ZM14 31 24 36 23 41 14 37Z"
          stroke="none"
          fill={steel}
        />
        <path
          d="M4 19 6 10 14 5 17 13 11 16ZM44 19 42 10 34 5 31 13 37 16Z"
          fill="#83613d"
        />
        <path
          d="M5 14 15 9M43 14 33 9M14 26 24 32 34 26M14 32 24 37 34 32"
          fill="none"
        />
        <path
          d="M6 11 14 5 18 14 24 18 30 14 34 5 42 11M15 20 24 24 33 20M24 24V31"
          stroke={ivory}
          fill="none"
        />
        <Jewel x={24} y={22} />
      </>
    );
  if (slot === 'Gloves')
    return (
      <g transform="rotate(16 24 24)">
        <path d="M14 31 6 20Q6 14 11 17L15 21 14 9Q16 4 19 8L20 15 20 5Q22 1 25 5L26 15 27 7Q30 4 32 8V17L34 12Q37 9 39 13L37 24 32 31 34 41 13 43Z" />
        <path d="M15 22 22 17 35 19 30 29 20 30Z" fill={steel} />
        <path d="M12 31 33 29 36 41 24 45 10 42Z" />
        <path d="M16 41 18 34 27 33 23 43Z" fill={steel} stroke="none" />
        <path
          d="M8 19 14 25M16 14 18 14M22 11H24M28 13H31M34 18H37M13 32 33 30M11 41 24 44 35 40"
          stroke={ivory}
          fill="none"
        />
        <Jewel x={25} y={23} scale={0.8} />
      </g>
    );
  if (slot === 'Pants')
    return (
      <>
        <path d="M11 6 37 6 40 17 36 42 27 42 24 22 21 42 12 42 8 17Z" />
        <path
          d="M11 14 20 17 18 29 13 26ZM13 33 18 35V40H14ZM28 17 35 14 30 29Z"
          stroke="none"
          fill={steel}
        />
        <path d="M10 11 24 14 38 11 37 6 11 6Z" fill="#83613d" />
        <path
          d="M10 22 20 27M38 22 28 27M12 31 17 34 22 31M36 31 31 34 26 31"
          fill="none"
        />
        <path
          d="M11 6H37M10 17 20 22M38 17 28 22M13 41H20M28 41H35"
          fill="none"
          stroke={ivory}
        />
        <Jewel x={24} y={11} scale={0.8} />
      </>
    );
  if (slot === 'Boots')
    return (
      <>
        <path d="M8 5 30 7 26 26 33 32 42 35 44 40 38 43 23 43 17 39 16 42 7 41 8 32 12 26Z" />
        <path
          d="M9 10 26 13 21 25 14 28ZM11 33 20 30 30 40 21 37 10 37Z"
          stroke="none"
          fill={steel}
        />
        <path
          d="M6 4 32 6 29 13 9 11ZM10 26 26 23 28 28 8 31Z"
          fill="#835f39"
        />
        <path
          d="M11 16 19 19 27 17M15 27 18 31M26 29 21 34M30 32 25 37M34 34 30 40"
          fill="none"
        />
        <path
          d="M7 4 32 6M12 12 14 24M10 27 26 24M32 32 42 35M8 38 17 37 24 41H40"
          stroke={ivory}
          fill="none"
        />
        <Jewel x={19} y={10} scale={0.85} />
      </>
    );
  if (slot.startsWith('Ring'))
    return (
      <g transform="rotate(24 24 24)">
        <path
          d="M24 10A16 17 0 1 0 24 44A16 17 0 1 0 24 10ZM24 17A10 12 0 1 1 24 41A10 12 0 1 1 24 17Z"
          fillRule="evenodd"
          fill={steel}
        />
        <path
          d="M10 17 15 19 12 28 8 25ZM38 17 33 19 36 28 40 25Z"
          fill={shade}
        />
        <path d="M11 15 17 6 24 4 31 6 37 15 24 23Z" fill="#83613d" />
        <path
          d="M15 13 24 20 33 13M8 27Q9 41 23 44M29 19Q36 22 34 31"
          fill="none"
          stroke={ivory}
        />
        <Jewel x={24} y={12} scale={1.55} />
      </g>
    );
  if (slot === 'Amulet' || slot.startsWith('Charm'))
    return (
      <>
        <path d="M4 7 14 20 24 25 34 20 44 7" fill="none" strokeWidth="3" />
        <path
          d="M4 6 14 19 24 24 34 19 44 6"
          stroke={ivory}
          strokeDasharray="2 3"
          fill="none"
        />
        <path d="M24 12 30 21 39 26 33 35 24 45 15 35 9 26 18 21Z" />
        <path d="M24 15 24 42 12 27 19 22Z" fill={steel} stroke="none" />
        <path d="M14 26 24 19 34 26 24 39Z" fill={shade} stroke={ivory} />
        <Jewel x={24} y={28} scale={1.35} />
      </>
    );
  if (slot === 'Ranged weapon')
    return (
      <>
        <path d="M6 7 41 42" fill="none" strokeWidth="1" />
        <path
          d="M6 7Q15 15 28 13L35 20Q33 32 41 42Q29 37 28 24L24 20Q11 19 6 7Z"
          fill={steel}
        />
        <path
          d="M7 40 42 5M9 33 15 33 15 39"
          fill="none"
          stroke={ivory}
          strokeWidth="2"
        />
        <path d="M33 7 44 4 41 15Z" fill={brass} />
        <Jewel x={30} y={18} scale={0.8} />
      </>
    );
  if (/weapon|melee|two-handed/i.test(slot))
    return (
      <g transform="rotate(44 24 24)">
        <path d="M22 33H26V46H22Z" fill={steel} />
        {slot.endsWith('bludgeoning') ? (
          <path
            d="M21 35V15L9 17 7 3 21 5 24 2 27 5 41 3 39 17 27 15V35Z"
            fill={steel}
          />
        ) : (
          <path d="M24 -2 30 10 28 33 20 33 18 10Z" fill={steel} />
        )}
        <path d="M24 1 24 32 21 29 20 11Z" fill={ivory} stroke="none" />
        <path
          d="M11 29 24 32 37 29 39 35 26 35 24 38 22 35 9 35Z"
          fill="#866339"
        />
        <path
          d="M11 29 24 32 37 29M22 40H26M22 44H26"
          fill="none"
          stroke={ivory}
        />
        <Jewel x={24} y={33} scale={0.9} />
      </g>
    );
  return (
    <>
      <path d="M24 3 42 10 40 25Q37 37 24 45Q11 37 8 25L6 10Z" />
      <path d="M24 8 37 13 35 26 24 39 13 26 11 13Z" fill={steel} />
      <path d="M24 8 37 13 35 26 24 39Z" />
      <path d="M24 3V43M8 15 24 24 40 15" fill="none" stroke={ivory} />
      <Jewel x={24} y={23} scale={1.4} />
    </>
  );
}

export function EtchedGear({
  slot,
  size = 42,
}: {
  slot: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill={shade}
      stroke={brass}
      strokeWidth="1.45"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <Equipment slot={slot} />
    </svg>
  );
}
