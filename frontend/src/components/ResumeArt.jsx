import DATA from '../data.js'

// A drawn line that "writes itself" (pathLength=1 so one dash length fits every line)
function Line({ d, w = 4, color = 'rgba(255,255,255,0.3)', delay = 0 }) {
  return (
    <path
      className="art-line"
      d={d}
      pathLength="1"
      fill="none"
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
      style={{ '--d': `${delay}s` }}
    />
  )
}

function Sparkle({ x, y, delay }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="art-twinkle" style={{ '--d': `${delay}s` }}>
        <path d="M0 -9 L2.2 -2.2 L9 0 L2.2 2.2 L0 9 L-2.2 2.2 L-9 0 L-2.2 -2.2Z" fill="#9db4ff" />
      </g>
    </g>
  )
}

export default function ResumeArt() {
  return (
    <svg className="resume-art" viewBox="0 0 400 420" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="ra-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#6c8cff" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#6c8cff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ra-scan" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9db4ff" stopOpacity="0" />
          <stop offset="100%" stopColor="#9db4ff" stopOpacity="0.35" />
        </linearGradient>
        <clipPath id="ra-clip">
          <rect x="100" y="60" width="200" height="280" rx="16" />
        </clipPath>
      </defs>

      {/* soft glow + orbit rings */}
      <circle cx="200" cy="210" r="190" fill="url(#ra-glow)" />
      <circle cx="200" cy="210" r="172" fill="none" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 9" />
      <g className="art-orbit">
        <circle cx="200" cy="210" r="140" fill="none" stroke="rgba(255,255,255,0.08)" />
        <circle cx="200" cy="70" r="5" fill="#3ecfa4" />
        <circle cx="340" cy="210" r="4" fill="#9db4ff" />
        <circle cx="102" cy="309" r="4" fill="#c4b5fd" />
      </g>

      {/* paper behind */}
      <rect
        x="104" y="70" width="200" height="280" rx="16"
        fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)"
        transform="rotate(-6 204 210)"
      />

      {/* main sheet */}
      <g className="art-float">
        <rect x="100" y="60" width="200" height="280" rx="16" fill="#111826" stroke="rgba(255,255,255,0.2)" />

        {/* header */}
        <circle cx="140" cy="105" r="18" fill="rgba(108,140,255,0.22)" stroke="#6c8cff" />
        <text x="140" y="110" textAnchor="middle" fontSize="13" fontWeight="700" fill="#9db4ff" fontFamily="'Bricolage Grotesque', sans-serif">
          {DATA.initials}
        </text>
        <Line d="M168 98 H262" w={6} color="rgba(255,255,255,0.85)" delay={0.2} />
        <Line d="M168 114 H226" w={4} color="rgba(255,255,255,0.35)" delay={0.5} />
        <path d="M120 142 H280" stroke="rgba(255,255,255,0.1)" />

        {/* education */}
        <Line d="M120 165 H162" w={4} color="#9db4ff" delay={0.8} />
        <Line d="M120 185 H280" delay={1.0} />
        <Line d="M120 199 H262" delay={1.2} />
        <Line d="M120 213 H240" delay={1.4} />

        {/* skills */}
        <Line d="M120 242 H172" w={4} color="#9db4ff" delay={1.7} />
        {[
          [120, 36, 1.9],
          [162, 48, 2.1],
          [216, 34, 2.3],
        ].map(([x, w, d]) => (
          <rect
            key={x}
            className="art-pop"
            x={x} y="254" width={w} height="16" rx="8"
            fill="rgba(108,140,255,0.22)" stroke="rgba(108,140,255,0.55)"
            style={{ '--d': `${d}s` }}
          />
        ))}
        <Line d="M120 288 H280" delay={2.5} />
        <Line d="M120 302 H250" delay={2.7} />

        {/* scanning light */}
        <g clipPath="url(#ra-clip)">
          <rect className="art-scan" x="100" y="40" width="200" height="40" fill="url(#ra-scan)" />
        </g>

        {/* done badge */}
        <circle className="art-ripple" cx="290" cy="330" r="22" fill="none" stroke="#3ecfa4" strokeWidth="2" />
        <g className="art-pop" style={{ '--d': '3s' }}>
          <circle cx="290" cy="330" r="22" fill="#3ecfa4" />
          <path d="M280 330 L287 337 L301 322" fill="none" stroke="#0b101a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>

      <Sparkle x={58} y={96} delay={0} />
      <Sparkle x={352} y={150} delay={1} />
      <Sparkle x={338} y={372} delay={2} />
      <Sparkle x={70} y={330} delay={1.5} />
    </svg>
  )
}
