/** Our own drawings of a chest X-ray, an axial CT slice and a brain MR slice. */
export function BannerArt() {
  const ribs = [62, 84, 106, 128, 150, 172, 194]
  return (
    <svg className="art" viewBox="530 0 590 250" preserveAspectRatio="xMaxYMid slice" aria-hidden>
      <defs>
        <linearGradient id="fade" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.7" stopColor="#fff" />
        </linearGradient>
        <mask id="fade-in" maskContentUnits="objectBoundingBox">
          <rect width="1" height="1" fill="url(#fade)" />
        </mask>
      </defs>

      <g mask="url(#fade-in)">
        <g transform="rotate(-8 645 155)">
          <rect x="545" y="40" width="200" height="240" rx="18" fill="#3a3f47" />
          <ellipse cx="605" cy="155" rx="45" ry="90" fill="#15181d" />
          <ellipse cx="690" cy="155" rx="45" ry="90" fill="#15181d" />
          <path d="M647 45V260" stroke="#8b929c" strokeWidth="20" strokeDasharray="13 4" />
          <g fill="none" stroke="#7b828c" strokeWidth="5" opacity="0.55">
            {ribs.map((y) => (
              <path key={y} d={`M640 ${y}q-55-16-80 30M654 ${y}q55-16 80 30`} />
            ))}
          </g>
          <ellipse cx="668" cy="190" rx="34" ry="40" fill="#8b929c" opacity="0.6" />
        </g>
      </g>

      <g transform="rotate(6 1015 140)">
        <rect x="925" y="28" width="180" height="240" rx="18" fill="#050608" />
        <ellipse cx="1012" cy="142" rx="68" ry="90" fill="#8a8d92" />
        <ellipse cx="1012" cy="142" rx="60" ry="82" fill="#1b1d21" />
        <ellipse cx="1012" cy="142" rx="56" ry="78" fill="#6d7076" />
        <g fill="none" stroke="#b4b7bc" strokeWidth="4" strokeLinecap="round">
          <path d="M1012 66v34M1012 182v36" />
          <path d="M985 90q-20 10-12 24t-14 24M1040 90q20 10 12 24t14 24" />
          <path d="M975 165q18 4 12 20t10 20M1050 165q-18 4-12 20t-10 20" />
        </g>
        <path d="M1008 118q-20 8-12 26t-8 26q22-6 20-28zM1016 118q20 8 12 26t8 26q-22-6-20-28z" fill="#101216" />
      </g>

      <rect x="688" y="0" width="248" height="232" rx="20" fill="#050608" />
      <ellipse cx="812" cy="108" rx="122" ry="96" fill="#9a9da2" />
      <ellipse cx="812" cy="108" rx="106" ry="82" fill="#777b81" />
      <path d="M800 46c-50-12-90 22-88 62s42 62 82 48c14-30-6-48 6-110zM824 46c50-12 90 22 88 62s-42 62-82 48c-14-30 6-48-6-110z" fill="#17191d" />
      <g stroke="#777b81" strokeWidth="2" fill="none">
        <path d="M790 100l-40-12-20-20M750 88l-28 14M788 116l-34 20-8 14M834 100l40-12 20-20M874 88l28 14M836 116l34 20 8 14" />
      </g>
      <circle cx="812" cy="96" r="17" fill="#c4c7cb" />
      <circle cx="798" cy="122" r="10" fill="#c4c7cb" />
      <circle cx="812" cy="170" r="21" fill="#d6d9dc" />
      <circle cx="812" cy="170" r="7" fill="#55585e" />
      <path d="M690 206q122 34 244 0" stroke="#8a8d92" strokeWidth="3" fill="none" />
    </svg>
  )
}
