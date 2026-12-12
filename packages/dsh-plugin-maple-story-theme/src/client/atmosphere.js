// Drift distances are whole tiles. The intermediate offset bends the path
// without a discontinuity where the animation loops.
const climates = {
  henesys: [
    'radial-gradient(ellipse 58% 69% at 14% 5%,#ffdc80a0,transparent 78%),linear-gradient(123deg,transparent 22%,#fff6b735 30%,transparent 37%)',
    'fall',
    41,
    26,
    54,
  ],
  ellinia: [
    'radial-gradient(ellipse 48% 34% at 52% 100%,#ffad4f71,transparent),linear-gradient(112deg,transparent 53%,#ffdb912b 58%,transparent 65%)',
    'float',
    29,
    17,
    38,
  ],
  blackmage: [
    'radial-gradient(ellipse 43% 64% at 83% 0%,#a6b9ff59,transparent),radial-gradient(ellipse 64% 24% at 8% 100%,#be833838,transparent)',
    'glint',
    52,
    37,
    15,
  ],
  kerning: [
    'linear-gradient(112deg,#ff55a531,transparent 28%,transparent 73%,#28cce03b)',
    'rain',
    11,
    6,
    0,
  ],
  elnath: [
    'radial-gradient(ellipse 59% 32% at 74% -8%,transparent 51%,#64f5d663 70%,#8fceff35 83%,transparent 100%),radial-gradient(ellipse 52% 28% at 22% 0%,#7eacff42,transparent)',
    'fall',
    51,
    28,
    22,
  ],
  sakura: [
    'radial-gradient(ellipse 72% 49% at 88% 10%,#ffc3d86b,transparent),radial-gradient(ellipse 54% 23% at 15% 100%,#fff3e336,transparent)',
    'fall',
    49,
    32,
    77,
  ],
  'town-henesys': [
    'radial-gradient(ellipse 68% 56% at 16% 0%,#ffe28b6b,transparent)',
    'wind',
    65,
    43,
    29,
  ],
  'town-ellinia': [
    'linear-gradient(115deg,transparent 20%,#c7ff9838 24%,transparent 29%,#acffcd21 32%,transparent 41%),radial-gradient(ellipse at 80% 100%,#28aa753d,transparent 59%)',
    'float',
    44,
    24,
    61,
  ],
  'town-orbis': [
    'radial-gradient(ellipse 69% 33% at 80% 5%,#fff3bc77,transparent),radial-gradient(ellipse 62% 27% at 12% 86%,#cceaff57,transparent)',
    'wind',
    83,
    55,
    14,
  ],
  'town-ludibrium': [
    'radial-gradient(ellipse at 8% 0%,#ffe14d45,transparent 41%),radial-gradient(ellipse at 97% 92%,#439bff42,transparent 42%)',
    'fall',
    43,
    24,
    33,
  ],
  'town-time': [
    'radial-gradient(ellipse at 50% 0%,#ffce8052,transparent 48%),linear-gradient(0deg,#2ec3af33,transparent 41%)',
    'glint',
    60,
    46,
    24,
  ],
}

export function atmosphereCss(id, tile) {
  const [light, motion, far, near, sway] = climates[id]
  const layers = [320, 480].map((size, index) => {
    const name = index ? 'maple-drift-near' : 'maple-drift'
    const selector = index ? 'body::after' : 'html::before'
    const dx = motion === 'wind' ? -size : motion === 'rain' ? size : 0
    const dy = motion === 'float' ? -size : motion === 'glint' || motion === 'wind' ? 0 : size
    const bend = index ? -sway : sway
    const x = dx / 2 + (dx ? 0 : bend)
    const y = dy / 2 + (dy ? 0 : bend)
    const opacity = index ? 0.56 : 0.76
    const pulse = motion === 'glint' || motion === 'float'
    const pad = `${sway + 2}px`
    const inset = [Math.max(dy, 0), Math.max(-dx, 0), Math.max(-dy, 0), Math.max(dx, 0)]
      .map((n) => (n ? `${n + 2}px` : pad))
      .map((n) => `-${n}`)
      .join(' ')
    return `${selector}{content:"";position:fixed;inset:${inset};z-index:${index - 2};pointer-events:none;
      background:var(--m-particles) ${index ? '71px 113px' : '0 0'} / ${size}px ${size}px repeat;
      opacity:${opacity};animation:${name} ${index ? near : far}s linear ${index ? '-9s' : '-21s'} infinite;}
      @keyframes ${name}{50%{transform:translate3d(${x}px,${y}px,0);opacity:${pulse ? 0.14 : opacity}}100%{transform:translate3d(${dx}px,${dy}px,0)}}`
  })
  // The root owns the distant sheet; it cannot inherit properties from body.
  return `@media (prefers-reduced-motion: no-preference) {
    :root { --m-particles:url("${tile}"); --m-sky:${light}; }
    ${layers.join('\n')}
  }`
}
