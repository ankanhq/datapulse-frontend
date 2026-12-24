// Characters people can use as their profile picture: people, animals and a few
// others. Drawn for Rowmira, each one a head on a plain ground, on a 64 by 64 grid.

const INK = "#10202A";

const Eyes = ({ y = 35, gap = 9, r = 2.7, color = INK }) => (
  <g className="eyes">
    {[32 - gap, 32 + gap].map((x) => (
      <g key={x}>
        <circle cx={x} cy={y} r={r} fill={color} />
        <circle cx={x + r * 0.35} cy={y - r * 0.4} r={r * 0.32} fill="#fff" />
      </g>
    ))}
  </g>
);
const Smile = ({ y = 44, w = 3.2, color = INK }) => (
  <path d={`M${32 - w} ${y}q${w / 2} ${w * 0.8} ${w} 0q${w / 2} ${w * 0.8} ${w} 0`} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
);
const Cheeks = ({ y = 41, gap = 14, color = "#FF8E8E" }) => (
  <g fill={color} opacity="0.55"><ellipse cx={32 - gap} cy={y} rx="3" ry="2" /><ellipse cx={32 + gap} cy={y} rx="3" ry="2" /></g>
);

const ANIMALS = {
  fox: { name: "Fox", ground: "#BFE6F5", art: (
    <>
      <path d="M12 12l15 10-13 14zM52 12L37 22l13 14z" fill="#E8762C" />
      <path d="M15.5 17l8 6-7 7zM48.5 17l-8 6 7 7z" fill="#5A2E1A" />
      <path d="M32 19c12 0 20 8 20 17 0 5-10 17-20 17S12 41 12 36c0-9 8-17 20-17z" fill="#F08A3C" />
      <path d="M12 36c8-3 15 1 20 10 5-9 12-13 20-10 0 5-10 17-20 17S12 41 12 36z" fill="#FFF6EC" />
      <Eyes y={35} gap={10} />
      <ellipse cx="32" cy="46.5" rx="3.4" ry="2.6" fill={INK} />
    </>
  ) },
  owl: { name: "Owl", ground: "#FFE48A", art: (
    <>
      <path d="M14 14c6 1 10 3 13 6h10c3-3 7-5 13-6-1 5-1 8 0 12v16c0 9-8 14-18 14s-18-5-18-14V26c1-4 1-7 0-12z" fill="#7A5A46" />
      <path d="M22 48c3-5 17-5 20 0-2 5-6 7-10 7s-8-2-10-7z" fill="#C9A98F" />
      <circle cx="23" cy="33" r="9.5" fill="#FFF6E6" /><circle cx="41" cy="33" r="9.5" fill="#FFF6E6" />
      <Eyes y={33} gap={8.5} r={4.6} />
      <path d="M32 37l3.6 4.5L32 47l-3.6-5.5z" fill="#F5A623" />
    </>
  ) },
  cat: { name: "Cat", ground: "#F9C9C0", art: (
    <>
      <path d="M13 12l14 9-13 13zM51 12l-14 9 13 13z" fill="#3E4A55" />
      <path d="M16.5 17l7 5-6.5 6zM47.5 17l-7 5 6.5 6z" fill="#F29C9C" />
      <ellipse cx="32" cy="37" rx="20" ry="17.5" fill="#4C5A66" />
      <ellipse cx="32" cy="45" rx="9" ry="6.5" fill="#E9EEF1" />
      {[22, 42].map((x) => <g key={x}><ellipse cx={x} cy="35" rx="4.2" ry="4.8" fill="#FFD84D" /><ellipse cx={x} cy="35" rx="1.5" ry="3.9" fill={INK} /></g>)}
      <path d="M29.5 41.5h5L32 44.5z" fill="#F29C9C" />
      <Smile y={45.5} />
      <path d="M8 40l9 1.5M8 46l9-1M56 40l-9 1.5M56 46l-9-1" stroke="#E9EEF1" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ) },
  bear: { name: "Bear", ground: "#BDE3C8", art: (
    <>
      <circle cx="16.5" cy="21" r="7.5" fill="#8A5A3B" /><circle cx="47.5" cy="21" r="7.5" fill="#8A5A3B" />
      <circle cx="16.5" cy="21" r="3.8" fill="#D9A77F" /><circle cx="47.5" cy="21" r="3.8" fill="#D9A77F" />
      <ellipse cx="32" cy="36" rx="20" ry="18.5" fill="#A06B47" />
      <ellipse cx="32" cy="43" rx="9.5" ry="7.5" fill="#EBC9A6" />
      <Eyes y={33} gap={9.5} />
      <ellipse cx="32" cy="40" rx="3.8" ry="2.7" fill={INK} />
      <Smile y={45} />
    </>
  ) },
  panda: { name: "Panda", ground: "#22B8FB", art: (
    <>
      <circle cx="16" cy="20" r="7.5" fill="#1C2830" /><circle cx="48" cy="20" r="7.5" fill="#1C2830" />
      <ellipse cx="32" cy="36" rx="20.5" ry="18.5" fill="#fff" />
      <ellipse cx="22.5" cy="35" rx="6" ry="7.5" transform="rotate(28 22.5 35)" fill="#1C2830" />
      <ellipse cx="41.5" cy="35" rx="6" ry="7.5" transform="rotate(-28 41.5 35)" fill="#1C2830" />
      <circle cx="23.5" cy="34.5" r="2.2" fill="#fff" /><circle cx="40.5" cy="34.5" r="2.2" fill="#fff" />
      <ellipse cx="32" cy="42" rx="3.2" ry="2.3" fill="#1C2830" />
      <Smile y={46} />
    </>
  ) },
  frog: { name: "Frog", ground: "#0F68A2", art: (
    <>
      <circle cx="20" cy="22" r="9" fill="#5CB85C" /><circle cx="44" cy="22" r="9" fill="#5CB85C" />
      <ellipse cx="32" cy="38" rx="22" ry="16" fill="#6CCB6C" />
      <circle cx="20" cy="22" r="6" fill="#fff" /><circle cx="44" cy="22" r="6" fill="#fff" />
      <Eyes y={22.5} gap={12} r={3.4} />
      <path d="M18 40c7 9 21 9 28 0" fill="none" stroke="#1E5B2E" strokeWidth="2.2" strokeLinecap="round" />
      <Cheeks y={40} gap={18.5} />
      <circle cx="29.5" cy="34" r="0.9" fill="#1E5B2E" /><circle cx="34.5" cy="34" r="0.9" fill="#1E5B2E" />
    </>
  ) },
  penguin: { name: "Penguin", ground: "#D6E9F5", art: (
    <>
      <path d="M32 10c13 0 20 10 20 24v22H12V34c0-14 7-24 20-24z" fill="#1F2E3A" />
      <path d="M32 27c3-6 15-6 15 6 0 9-5 23-15 23S17 42 17 33c0-12 12-12 15-6z" fill="#fff" />
      <Eyes y={33} gap={8} />
      <path d="M26.5 38.5c3-3 8-3 11 0-2 4.5-9 4.5-11 0z" fill="#F5A623" />
      <Cheeks y={40} gap={11.5} />
    </>
  ) },
  rabbit: { name: "Rabbit", ground: "#D9CDF3", art: (
    <>
      <ellipse cx="23" cy="17" rx="5.5" ry="13" transform="rotate(-8 23 17)" fill="#fff" /><ellipse cx="41" cy="17" rx="5.5" ry="13" transform="rotate(8 41 17)" fill="#fff" />
      <ellipse cx="23" cy="18" rx="2.6" ry="9" transform="rotate(-8 23 18)" fill="#F7B6BE" /><ellipse cx="41" cy="18" rx="2.6" ry="9" transform="rotate(8 41 18)" fill="#F7B6BE" />
      <ellipse cx="32" cy="40" rx="18" ry="15.5" fill="#fff" />
      <Eyes y={38} gap={8.5} />
      <path d="M29.8 42.5h4.4L32 45z" fill="#F08A98" />
      <Smile y={46} />
      <Cheeks y={44} gap={12.5} />
    </>
  ) },
};


const Brows = ({ color, y = 29.5, gap = 7.5 }) => (
  <path d={`M${29 - gap} ${y + 0.6}q3-1.8 6 0M${29 + gap} ${y + 0.6}q3-1.8 6 0`} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
);
const Glasses = ({ color = INK }) => (
  <g fill="#fff" fillOpacity="0.25" stroke={color} strokeWidth="1.5">
    <rect x="18.8" y="29.8" width="11" height="9.4" rx="4.2" /><rect x="34.2" y="29.8" width="11" height="9.4" rx="4.2" /><path d="M29.8 33.5q2.2-1.4 4.4 0" fill="none" />
  </g>
);

/** A doll's head and shoulders. `behind` is drawn under the face, `front` over it. */
const Doll = ({ skin, shade, shirt, hair, behind, front, blush = "#F0787A" }) => (
  <>
    {behind}
    <path d="M10 66c0-10 9-15 22-15s22 5 22 15z" fill={shirt} />
    <path d="M27 45h10v7c0 3-10 3-10 0z" fill={shade} />
    <circle cx="16.5" cy="36" r="3.2" fill={shade} /><circle cx="47.5" cy="36" r="3.2" fill={shade} />
    <path d="M32 17c10 0 15.5 7 15.5 17S41 50 32 50s-15.5-6-15.5-16S22 17 32 17z" fill={skin} />
    <Brows color={hair} />
    <Eyes y={35} gap={7.5} r={2.3} />
    <path d="M31 39q1 1.2 2 0" fill="none" stroke={shade} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M28.5 43q3.5 3.2 7 0" fill="none" stroke="#8C3B3B" strokeWidth="1.7" strokeLinecap="round" />
    <Cheeks y={40.5} gap={11} color={blush} />
    {front}
  </>
);

const PEOPLE = {
  maya: { name: "Long dark hair", ground: "#FFD84D", art: (
    <Doll skin="#D99A6C" shade="#C4814F" shirt="#E0608C" hair="#2B1A14"
      behind={<path d="M32 9c14 0 20 9 20 22 0 10 2 18 4 25H8c2-7 4-15 4-25C12 18 18 9 32 9z" fill="#2B1A14" />}
      front={<path d="M15.5 34C14 20 21 12.5 32 12.5S50 20 48.5 34c-3-6-7-9.5-13-13-4 6-11 10-20 13z" fill="#3A241B" />} />
  ) },
  leo: { name: "Curly hair", ground: "#22B8FB", art: (
    <Doll skin="#8A5638" shade="#734529" shirt="#FFD84D" hair="#1B1210" blush="#C4553F"
      front={<path d="M15 31c-5-2-5-9 0-11-1-6 5-9 9-7 2-5 11-6 14-1 5-2 10 2 9 7 5 1 6 9 2 12-2-4-5-6-8-6-6 0-12 0-18 0-4 0-6 2-8 6z" fill="#1B1210" />} />
  ) },
  nora: { name: "Headscarf", ground: "#BDE3C8", art: (
    <Doll skin="#EBB98F" shade="#D79F72" shirt="#0B5688" hair="#4A2E20"
      behind={<path d="M32 9c13 0 19 9 19 23 0 9 1 15 5 22H8c4-7 5-13 5-22C13 18 19 9 32 9z" fill="#0F68A2" />}
      front={<><path d="M32 9c13 0 18.5 10 18 24-.5 10-7 19-18 20-11-1-17.5-10-18-20C13.5 19 19 9 32 9zM32 20c-8.5 0-13 6-13 14s5 14.5 13 14.5S45 42 45 34s-4.5-14-13-14z" fillRule="evenodd" fill="#1577B5" /><path d="M20 50c6 5 18 5 26-1l5 9H14z" fill="#1577B5" /></>} />
  ) },
  sam: { name: "Glasses", ground: "#F9C9C0", art: (
    <Doll skin="#F6CFAE" shade="#E3B189" shirt="#2F4858" hair="#A5542B"
      front={<><path d="M15.8 32C13 20 20 11 32 11c6-3 17 3 16.5 14 0 3 0 5-.7 7-1.3-4-3-6-5-8-8 2-16 1-21-2-3 2-5 6-6 10z" fill="#B8622F" /><Glasses /></>} />
  ) },
  arjun: { name: "Turban", ground: "#D9CDF3", art: (
    <Doll skin="#C98B5E" shade="#B07344" shirt="#12958A" hair="#231610"
      front={<><path d="M16.5 38c0 11 6 16 15.5 16s15.5-5 15.5-16c-2 4-5 4.5-8 3-4-2-11-2-15 0-3 1.5-6 1-8-3zM28 43.5q4-1.5 8 0-1 3.5-4 3.5t-4-3.5z" fillRule="evenodd" fill="#231610" /><path d="M14 30C10 17 20 8 32 8s22 9 18 22c-5-6-11-8-18-8s-13 2-18 8z" fill="#F08A2C" /><path d="M15 26c6-9 14-13 23-17M49 26c-5-9-12-13-19-17M32 22c-3-4-3-9 0-14 3 5 3 10 0 14z" fill="none" stroke="#C8661F" strokeWidth="1.3" /></>} />
  ) },
  june: { name: "Bob haircut", ground: "#A7DDF2", art: (
    <Doll skin="#FBDDC2" shade="#EABF9C" shirt="#D9560D" hair="#1E2430"
      behind={<path d="M32 10c14 0 19 9 19 22 0 6 0 11-2 16-8 2-26 2-34 0-2-5-2-10-2-16 0-13 5-22 19-22z" fill="#161B25" />}
      front={<path d="M15.5 36C13 20 20 12 32 12s19 8 16.5 24c-1-4-1.5-7-2-9.5-9 1.5-20 1.5-29 0-.5 2.5-1 5.5-2 9.5z" fill="#232B39" />} />
  ) },
  otto: { name: "Beard", ground: "#0C2A38", art: (
    <Doll skin="#F2BE97" shade="#DBA077" shirt="#C2356B" hair="#7B4A28"
      front={<><path d="M16 34c0 14 5 21 16 21s16-7 16-21c-1.5 4-4 6-7 5.5-5-1.5-13-1.5-18 0-3 .5-5.5-1.5-7-5.5zM27.5 43q4.5-2 9 0-1 4-4.5 4t-4.5-4z" fillRule="evenodd" fill="#8A5430" /><path d="M15.5 32C13 19 20 11 32 11s19 8 16.5 21c-1.5-4-3.5-7-6-9-7 1-14 1-21 0-2.5 2-4.5 5-6 9z" fill="#8A5430" /></>} />
  ) },
  rose: { name: "Silver bun", ground: "#FFE48A", art: (
    <Doll skin="#F3C9A8" shade="#DEAA83" shirt="#8B4FC6" hair="#9AA5AC"
      behind={<circle cx="32" cy="10.5" r="7.5" fill="#C3CBD0" />}
      front={<><path d="M15.5 35C12.5 20 20 13 32 13s19.5 7 16.5 22c-1.5-6-5-10-9-12-4 2-11 2-15 0-4 2-7.5 6-9 12z" fill="#D9DFE3" /><Glasses color="#8B4FC6" /></>} />
  ) },
};

const OTHERS = {
  robot: { name: "Robot", ground: "#0F68A2", art: (
    <>
      <path d="M32 8v8" stroke="#C9D8E2" strokeWidth="2.4" /><circle cx="32" cy="8" r="3.4" fill="#FFD84D" />
      <rect x="6.5" y="30" width="7" height="13" rx="3" fill="#8FB3C9" /><rect x="50.5" y="30" width="7" height="13" rx="3" fill="#8FB3C9" />
      <rect x="11" y="16" width="42" height="38" rx="12" fill="#DDE8EF" /><rect x="16" y="23" width="32" height="20" rx="9" fill="#12303F" />
      <circle cx="25" cy="32" r="3.6" fill="#22D3FB" /><circle cx="39" cy="32" r="3.6" fill="#22D3FB" /><path d="M28 38q4 2.6 8 0" fill="none" stroke="#22D3FB" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M26 48.5h12" stroke="#A9BFCC" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="2.4 2.6" />
    </>
  ) },
  astronaut: { name: "Astronaut", ground: "#141B3A", art: (
    <>
      <g fill="#FFE48A"><circle cx="10" cy="12" r="1.2" /><circle cx="55" cy="18" r="1.5" /><circle cx="7" cy="34" r="1" /><circle cx="50" cy="7" r="1" /></g>
      <path d="M12 66c0-9 8-14 20-14s20 5 20 14z" fill="#DDE4EA" /><circle cx="32" cy="32" r="21.5" fill="#F4F7F9" />
      <rect x="15.5" y="19" width="33" height="26" rx="13" fill="#D99A6C" />
      <path d="M16 31c0-8 6-12 16-12s16 4 16 12c-4-4-9-6-16-6s-12 2-16 6z" fill="#3A241B" />
      <Eyes y={33} gap={7} r={2.3} /><path d="M28.5 39q3.5 3 7 0" fill="none" stroke="#8C3B3B" strokeWidth="1.7" strokeLinecap="round" />
      <rect x="15.5" y="19" width="33" height="26" rx="13" fill="none" stroke="#F5A623" strokeWidth="2.2" /><path d="M20 29c1-3.5 3-5.5 6-6.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.8" />
    </>
  ) },
  ghost: { name: "Ghost", ground: "#5A63D8", art: (
    <>
      <path d="M32 9c13 0 19 10 19 22v23c-3 3-6 2-8-1-3 4-7 4-11 0-4 4-8 4-11 0-2 3-5 4-8 1V31C13 19 19 9 32 9z" fill="#F7F9FF" />
      <Eyes y={30} gap={7.5} r={3.4} /><ellipse cx="32" cy="39" rx="3" ry="3.8" fill={INK} /><Cheeks y={36.5} gap={13} />
    </>
  ) },
  alien: { name: "Alien", ground: "#2A1B4A", art: (
    <>
      <path d="M22 16L17 7M42 16l5-9" stroke="#8FE36B" strokeWidth="2.4" strokeLinecap="round" /><circle cx="17" cy="7" r="3" fill="#C6F7A9" /><circle cx="47" cy="7" r="3" fill="#C6F7A9" />
      <path d="M32 13c13 0 20 8 20 18S42 55 32 55 12 41 12 31s7-18 20-18z" fill="#8FE36B" />
      <ellipse cx="23" cy="33" rx="6" ry="8" transform="rotate(-22 23 33)" fill="#1B1330" /><ellipse cx="41" cy="33" rx="6" ry="8" transform="rotate(22 41 33)" fill="#1B1330" />
      <circle cx="24.5" cy="30" r="1.8" fill="#fff" /><circle cx="42.5" cy="30" r="1.8" fill="#fff" /><path d="M28.5 46q3.5 2.8 7 0" fill="none" stroke="#2F6B1E" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ) },
  dino: { name: "Dinosaur", ground: "#FFC94D", art: (
    <>
      <path d="M20 17l3-9 6 6 3-8 4 8 6-6 3 9z" fill="#F0784A" />
      <path d="M32 13c12 0 19 7 19 17 0 5 3 7 3 13 0 8-10 12-22 12S10 51 10 43c0-6 3-8 3-13 0-10 7-17 19-17z" fill="#2FA38A" />
      <path d="M14 45c5-6 31-6 36 0-2 5-9 7.5-18 7.5S16 50 14 45z" fill="#BFEBDD" />
      <Eyes y={30} gap={10} r={3.2} /><circle cx="28" cy="38" r="1.2" fill="#17584A" /><circle cx="36" cy="38" r="1.2" fill="#17584A" />
      <path d="M20 45.5q12 5 24 0" fill="none" stroke="#17584A" strokeWidth="1.8" strokeLinecap="round" /><path d="M24 46.8l1.8 3 1.8-2.5zM36.4 47.3l1.8 2.5 1.8-3z" fill="#fff" />
    </>
  ) },
  monster: { name: "Monster", ground: "#F3B6CF", art: (
    <>
      <path d="M16 20L9 9l13 5zM48 20l7-11-13 5z" fill="#FFF1CF" />
      <path d="M32 11c13 0 20 9 20 21 0 9 1 15 3 22-4 1-6-1-8-3-2 4-6 4-8 1-2 4-6 4-7 0-1 4-5 4-7 0-2 3-6 3-8-1-2 2-4 4-8 3 2-7 3-13 3-22 0-12 7-21 20-21z" fill="#7B4FD0" />
      <circle cx="32" cy="29" r="9.5" fill="#fff" /><circle cx="32" cy="30" r="5" fill="#22B8FB" /><circle cx="32" cy="30" r="2.5" fill={INK} /><circle cx="33.8" cy="27.8" r="1.4" fill="#fff" />
      <path d="M22 42q10 6 20 0-2 7-10 7t-10-7z" fill="#3A1D73" /><path d="M26 43.8l2 3 2-2.2zM34 44.6l2 2.2 2-3z" fill="#fff" />
    </>
  ) },
  sun: { name: "Sunshine", ground: "#22B8FB", art: (
    <>
      <g stroke="#FFD84D" strokeWidth="5" strokeLinecap="round"><path d="M32 6v4M32 54v4M6 32h4M54 32h4M13.6 13.6l2.8 2.8M47.6 47.6l2.8 2.8M50.4 13.6l-2.8 2.8M16.4 47.6l-2.8 2.8" /></g>
      <circle cx="32" cy="32" r="18" fill="#FFDD57" />
      <path d="M17.5 27.5h29c0 6-3 8.5-6.5 8.5s-6-2-7-5h-2c-1 3-3.5 5-7 5s-6.5-2.5-6.5-8.5z" fill={INK} /><path d="M21 30l4-1.5M37 30l4-1.5" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
      <path d="M26 40.5q6 5 12 0" fill="none" stroke="#B26A00" strokeWidth="2" strokeLinecap="round" />
    </>
  ) },
  cup: { name: "Coffee cup", ground: "#E9D5BE", art: (
    <>
      <path d="M24 13c-3-3 3-4 0-8M32 13c-3-3 3-4 0-8M40 13c-3-3 3-4 0-8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M47 26h5c5 0 6 4 6 7 0 6-5 9-12 9" fill="none" stroke="#0F68A2" strokeWidth="4" />
      <path d="M11 19h39v18c0 11-8 18-19.5 18S11 48 11 37z" fill="#1577B5" /><ellipse cx="30.5" cy="19" rx="19.5" ry="4.5" fill="#5A2E1A" /><path d="M11 19c0 2.6 8.7 4.7 19.5 4.7S50 21.6 50 19" fill="none" stroke="#BFE6F5" strokeWidth="1.8" />
      <g transform="translate(-1.5 1)"><Eyes y={35} gap={7.5} r={2.6} color="#fff" /><path d="M28.5 41q3.5 3.2 7 0" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /><Cheeks y={39.5} gap={12.5} /></g>
    </>
  ) },
};

export const GROUPS = [
  { title: "People", items: PEOPLE },
  { title: "Animals", items: ANIMALS },
  { title: "More", items: OTHERS },
];
const ALL = { ...PEOPLE, ...ANIMALS, ...OTHERS };
export const isCharacter = (name) => Object.hasOwn(ALL, name);

export default function Character({ name, className = "" }) {
  const c = ALL[name];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" fill={c.ground} />
      {c.art}
    </svg>
  );
}
