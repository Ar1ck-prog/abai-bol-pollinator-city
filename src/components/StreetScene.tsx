// Иллюстрация улицы из прототипа: «сейчас» (тополя, карагачи, жара) и «после посадок»
// (липы, софора, клумбы у арыка, пчёлы). Один SVG, без картинок: лёгкий и чёткий на проекторе.

type Props = { after?: boolean; uid: string; className?: string; title?: string };

const dots = (cx: number, cy: number, rx: number, ry: number, n: number, col: string, r: number) => {
  const out: React.ReactNode[] = [];
  let k = 7;
  for (let i = 0; i < n; i++) {
    k = (k * 37 + 11) % 97;
    const a = (k / 97) * 6.283, d = ((k * 13) % 97) / 97;
    out.push(<circle key={i} cx={(cx + Math.cos(a) * rx * d).toFixed(1)} cy={(cy + Math.sin(a) * ry * d).toFixed(1)} r={r} fill={col} />);
  }
  return out;
};
const Trunk = ({ x, w, y1 }: { x: number; w: number; y1: number }) => <rect x={x - w / 2} y={y1} width={w} height={348 - y1} fill="#6B5A48" />;
const Poplar = ({ x }: { x: number }) => (<g><Trunk x={x} w={8} y1={200} /><ellipse cx={x} cy={190} rx={27} ry={108} fill="#557A43" /><ellipse cx={x - 8} cy={168} rx={10} ry={70} fill="#6A9152" opacity=".7" /></g>);
const Karagach = ({ x, dry }: { x: number; dry?: boolean }) => (
  <g>
    <Trunk x={x} w={12} y1={240} />
    <circle cx={x} cy={235} r={62} fill={dry ? "#8C9B66" : "#668A4E"} />
    <circle cx={x - 25} cy={215} r={34} fill={dry ? "#9AA870" : "#759A5A"} />
    {dry && (<>
      <circle cx={x + 22} cy={212} r={17} fill="#C5CCAE" /><circle cx={x + 32} cy={252} r={12} fill="#C5CCAE" />
      <path d={`M${x + 18} 192 l38 -48 M${x + 36} 168 l22 -6 M${x - 22} 188 l-26 -42 M${x + 40} 228 l30 -14`} stroke="#7A6A5A" strokeWidth={5} strokeLinecap="round" fill="none" />
    </>)}
  </g>
);
const Akaciya = ({ x }: { x: number }) => (<g><Trunk x={x} w={10} y1={240} /><circle cx={x - 30} cy={240} r={40} fill="#7FA35C" /><circle cx={x + 25} cy={235} r={42} fill="#76994F" /><circle cx={x} cy={205} r={45} fill="#86AE63" />{dots(x, 225, 60, 50, 22, "#FFFFFF", 4)}</g>);
const Lipa = ({ x }: { x: number }) => (<g><Trunk x={x} w={12} y1={250} /><ellipse cx={x} cy={222} rx={72} ry={86} fill="#5F9449" /><ellipse cx={x - 20} cy={200} rx={40} ry={50} fill="#6FA556" />{dots(x, 222, 62, 74, 26, "#F2D45C", 3.6)}</g>);
const Sofora = ({ x }: { x: number }) => (<g><Trunk x={x} w={11} y1={255} /><ellipse cx={x} cy={232} rx={78} ry={70} fill="#6FA055" /><ellipse cx={x + 18} cy={214} rx={42} ry={38} fill="#7DB063" />{dots(x, 232, 70, 60, 26, "#F4EFC8", 3.6)}</g>);
const Bed = ({ x0, x1 }: { x0: number; x1: number }) => {
  const c = ["#8A6BD1", "#5B7FD6", "#E07AA8", "#F2C230", "#8A6BD1"];
  const fl: React.ReactNode[] = [];
  for (let x = x0 + 8, i = 0; x < x1 - 6; x += 11, i++) fl.push(<circle key={i} cx={x} cy={314 - (i % 3) * 3} r={4.2} fill={c[i % 5]} />);
  return <g><rect x={x0} y={316} width={x1 - x0} height={18} rx={9} fill="#5E9A4C" />{fl}</g>;
};
const Bee = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x},${y})`} className="street-bee">
    <ellipse rx={6} ry={4.5} fill="#F2C230" /><path d="M-2 -4.4v8.8M2 -4.4v8.8" stroke="#2A2A2A" strokeWidth={1.6} />
    <ellipse cx={-1} cy={-6} rx={4} ry={3} fill="#FFFFFF" opacity=".85" /><ellipse cx={3} cy={-6} rx={3.5} ry={2.6} fill="#FFFFFF" opacity=".85" />
  </g>
);
const BLD: [number, number, number, string][] = [[0, 150, 170, "#D8CDBB"], [150, 330, 140, "#C9C3B6"], [330, 470, 185, "#D3C6B0"], [470, 640, 150, "#C4BFB4"], [640, 800, 175, "#D6CCBD"]];

export function StreetScene({ after = false, uid, className = "", title }: Props) {
  const xs = [110, 270, 430, 590, 730];
  const tb = after ? ["Воздух в тени +34°C", "Асфальт +40°C"] : ["Воздух +38°C", "Асфальт +52°C"];
  return (
    <svg viewBox="0 0 800 450" className={className} role="img" aria-label={title ?? (after ? "Улица после посадок: липы, софора, клумбы вдоль арыка и пчёлы" : "Улица сейчас: тополя и карагачи, один засох, корма для пчёл почти нет")} preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#BFDDF2" /><stop offset="1" stopColor="#EAF4FA" /></linearGradient></defs>
      <rect width="800" height="450" fill={`url(#sky-${uid})`} />
      <polygon points="0,200 90,120 160,150 250,78 340,140 430,92 520,150 610,88 700,132 800,104 800,240 0,240" fill="#9DB2C3" />
      <polygon points="250,78 228,98 244,96 258,104 272,96" fill="#F4F7FA" /><polygon points="610,88 590,106 606,104 620,110 632,102" fill="#F4F7FA" /><polygon points="430,92 414,108 428,106 442,112" fill="#F4F7FA" />
      {BLD.map(([x0, x1, y, c]) => {
        const w: React.ReactNode[] = [];
        for (let wx = x0 + 14; wx < x1 - 14; wx += 26) for (let wy = y + 18; wy < 300; wy += 30) w.push(<rect key={`${wx}-${wy}`} x={wx} y={wy} width={12} height={16} fill="#9FB4C2" opacity=".75" />);
        return <g key={x0}><rect x={x0} y={y} width={x1 - x0} height={330 - y} fill={c} />{w}</g>;
      })}
      <rect y="316" width="800" height="16" fill={after ? "#7DAF5A" : "#A8A46E"} />
      <rect y="332" width="800" height="20" fill="#CFCBC2" />
      <rect y="352" width="800" height="9" fill={after ? "#6FA3BE" : "#A39C8E"} />
      <rect y="361" width="800" height="89" fill="#5F6266" />
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={20 + i * 70} y="404" width="36" height="4" fill="#E9E9E9" />)}
      {after
        ? xs.map((x, i) => <ellipse key={x} cx={x + 10} cy={380} rx={i === 4 ? 60 : 78} ry={16} fill="#000" opacity=".2" />)
        : (<><ellipse cx="120" cy="372" rx="26" ry="7" fill="#000" opacity=".15" /><ellipse cx="440" cy="372" rx="26" ry="7" fill="#000" opacity=".15" /><ellipse cx="275" cy="378" rx="50" ry="12" fill="#000" opacity=".15" /><ellipse cx="735" cy="378" rx="50" ry="12" fill="#000" opacity=".15" /></>)}
      {after ? (
        <>
          <Lipa x={110} /><Sofora x={270} /><Lipa x={430} /><Sofora x={590} /><Akaciya x={730} />
          <Bed x0={150} x1={225} /><Bed x0={320} x1={385} /><Bed x0={480} x1={540} /><Bed x0={640} x1={675} />
          <Bee x={205} y={290} /><Bee x={360} y={300} /><Bee x={520} y={286} /><Bee x={150} y={230} /><Bee x={470} y={250} />
        </>
      ) : (
        <><Poplar x={110} /><Karagach x={270} /><Poplar x={430} /><Karagach x={590} dry /><Akaciya x={730} /></>
      )}
      <g fontFamily="var(--font-manrope), Manrope, sans-serif">
        <rect x="16" y="16" width="190" height="56" rx="10" fill="#FFFFFF" opacity=".92" />
        <text x="30" y="40" fontSize="16" fontWeight="700" fill={after ? "#0B7A57" : "#A8430C"}>{tb[0]}</text>
        <text x="30" y="61" fontSize="13" fill="#4D5450">{tb[1]} · июль, 15:00</text>
        {after && (<><rect x="680" y="16" width="104" height="56" rx="12" fill="#0B7A57" /><text x="732" y="53" fontSize="26" fontWeight="800" fill="#FFFFFF" textAnchor="middle">−4°C</text></>)}
      </g>
    </svg>
  );
}
