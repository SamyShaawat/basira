// Our own drawings for the cards of the tour, one per step, in the style of the start page's.
import type { ReactNode } from 'react'
import { BannerArt } from './BannerArt'

/** An axial chest slice around (x, y), 80 wide. */
const slice = (x: number, y: number) => (
  <g>
    <rect x={x - 46} y={y - 42} width="92" height="84" rx="8" fill="#050608" />
    <ellipse cx={x} cy={y} rx="40" ry="33" fill="#8a8d92" />
    <ellipse cx={x - 17} cy={y - 3} rx="14" ry="22" fill="#17191d" />
    <ellipse cx={x + 17} cy={y - 3} rx="14" ry="22" fill="#17191d" />
    <circle cx={x} cy={y + 18} r="7" fill="#d6d9dc" />
  </g>
)

/** A line of a list, or of text. */
const bar = (x: number, y: number, width: number, fill = '#94a3b8') => (
  <rect x={x} y={y} width={width} height="6" rx="3" fill={fill} />
)

const rows = [20, 61, 102]

const art: ReactNode[] = [
  null,
  // A folder with scans in it.
  <>
    {slice(215, 55)}
    {slice(250, 62)}
    <path d="M120 50q0-10 10-10h50l14 16h66q10 0 10 10v55q0 10-10 10h-130q-10 0-10-10z" fill="#3b82f6" />
    <rect x="120" y="66" width="150" height="65" rx="10" fill="#60a5fa" />
  </>,
  // The list of series, one chosen.
  <>
    {rows.map((y, index) => (
      <g key={y}>
        <rect x="80" y={y} width="240" height="34" rx="8" fill="#1f2937" stroke={index ? '#334155' : '#3b82f6'} strokeWidth="2" />
        <rect x="88" y={y + 5} width="24" height="24" rx="4" fill="#050608" />
        <circle cx="100" cy={y + 17} r="8" fill="#8a8d92" />
        {bar(124, y + 9, 140 - index * 24, '#e5edf8')}
        {bar(124, y + 21, 90 - index * 12, '#475569')}
      </g>
    ))}
  </>,
  // A stack of slices and the wheel.
  <>
    {slice(120, 62)}
    {slice(145, 72)}
    {slice(170, 82)}
    {slice(195, 92)}
    <rect x="285" y="42" width="40" height="66" rx="20" fill="none" stroke="#fff" strokeWidth="4" />
    <path d="M305 54v18" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <path d="M305 20l11 14h-22zM305 130l11-14h-22z" fill="#fdc412" />
  </>,
  // A nodule measured, an angle and a slider.
  <>
    <g transform="translate(-60 -70) scale(2)">{slice(95, 73)}</g>
    <circle cx="96" cy="70" r="7" fill="#d6d9dc" />
    <path d="M89 86h14M89 81v10M103 81v10" stroke="#fdc412" strokeWidth="2" />
    <rect x="232" y="24" width="130" height="55" rx="10" fill="#1f2937" />
    <path d="M248 66l92-30M248 66l40-5" stroke="#22c55e" strokeWidth="4" strokeLinecap="round" />
    <rect x="232" y="103" width="130" height="12" rx="6" fill="#64748b" />
    <circle cx="315" cy="109" r="11" fill="#fff" stroke="#3b82f6" strokeWidth="4" />
  </>,
  // The image goes to the PC beside it, and to no cloud.
  <>
    {slice(200, 48)}
    <path d="M70 120a22 22 0 0 1 8-43a30 30 0 0 1 56 5a19 19 0 0 1 0 38z" fill="#64748b" />
    <path d="M150 80l20-14M152 62l16 20" stroke="#f87171" strokeWidth="4" strokeLinecap="round" />
    <path d="M240 68l28 18" stroke="#22c55e" strokeWidth="4" strokeLinecap="round" />
    <rect x="272" y="70" width="90" height="56" rx="6" fill="none" stroke="#fff" strokeWidth="4" />
    <path d="M317 128v10M297 140h40" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
  </>,
  // An image being read, and the progress of the run.
  <>
    {slice(200, 62)}
    <path d="M154 60h92" stroke="#60a5fa" strokeWidth="8" opacity="0.6" />
    <rect x="100" y="124" width="200" height="10" rx="5" fill="#334155" />
    <rect x="100" y="124" width="124" height="10" rx="5" fill="#3b82f6" />
  </>,
  // Observations, a question and a report.
  <>
    {rows.map((y) => (
      <g key={y}>
        <rect x="40" y={y} width="150" height="34" rx="8" fill="#1f2937" />
        <circle cx="58" cy={y + 17} r="9" fill="#8a8d92" />
        {bar(76, y + 9, 96, '#e5edf8')}
        {bar(76, y + 21, 64, '#475569')}
      </g>
    ))}
    <rect x="220" y="20" width="130" height="32" rx="14" fill="#3b82f6" />
    <rect x="240" y="60" width="130" height="32" rx="14" fill="#334155" />
    <rect x="245" y="100" width="100" height="42" rx="6" fill="#f1f5f9" />
    {bar(255, 110, 60)}
    {bar(255, 121, 80)}
    {bar(255, 132, 48)}
  </>,
  // Again, any time.
  <>
    <circle cx="200" cy="72" r="40" fill="#3b82f6" />
    <path d="M148 72a52 52 0 1 0 12-33" fill="none" stroke="#fdc412" strokeWidth="5" />
    <path d="M152 24v24h24z" fill="#fdc412" />
    <text x="200" y="90" textAnchor="middle" fontSize="52" fontWeight="700" fill="#fff">
      ?
    </text>
    <rect x="145" y="134" width="110" height="8" rx="4" fill="#475569" />
  </>,
]

export function TourArt({ step }: { step: number }) {
  return (
    <div className="tour-art">
      {step === 0 ? (
        <BannerArt />
      ) : (
        <svg viewBox="0 0 400 150" aria-hidden>
          {art[step]}
        </svg>
      )}
    </div>
  )
}
