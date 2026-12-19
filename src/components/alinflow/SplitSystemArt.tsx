import { useId } from "react";

const airPaths = [
  "M43 76C45 105 13 107 4 136",
  "M69 74C73 111 27 117 20 155",
  "M96 72C103 115 56 123 49 168",
  "M124 70C135 118 92 131 88 174",
  "M153 68C166 118 131 134 132 169",
  "M181 66C195 105 171 129 179 158",
];

export function SplitSystemArt() {
  const id = useId();
  const paint = (key: string) => `url(#${id}-${key})`;
  return (
    <svg className="wd-system-art" viewBox="0 0 360 175" aria-hidden="true" focusable="false" fill="none">
      <defs>
        <linearGradient id={`${id}-porcelain`} x2="0" y2="1">
          <stop stopColor="#b6cfdf" />
          <stop offset=".08" stopColor="#f4fbff" />
          <stop offset=".3" stopColor="#fff" />
          <stop offset=".78" stopColor="#e0edf5" />
          <stop offset="1" stopColor="#a5c1d5" />
        </linearGradient>
        <linearGradient id={`${id}-side`} x2="1" y2=".25">
          <stop stopColor="#94b7ce" />
          <stop offset=".54" stopColor="#7696af" />
          <stop offset="1" stopColor="#496b86" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x2=".12" y2="1">
          <stop stopColor="#a1bbd1" />
          <stop offset="1" stopColor="#ebf8ff" />
        </linearGradient>
        <linearGradient id={`${id}-outlet`} x2="0" y2="1">
          <stop stopColor="#081d32" />
          <stop offset=".65" stopColor="#174360" />
          <stop offset="1" stopColor="#64b4c6" />
        </linearGradient>
        <linearGradient id={`${id}-air`} x1="0" y1="70" x2="0" y2="172" gradientUnits="userSpaceOnUse">
          <stop stopColor="#43f8f2" stopOpacity=".94" />
          <stop offset=".55" stopColor="#4ddfe5" stopOpacity=".5" />
          <stop offset="1" stopColor="#49d8fa" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-metal`} x2=".92" y2=".6">
          <stop stopColor="#fff" />
          <stop offset=".7" stopColor="#d8e9f4" />
          <stop offset="1" stopColor="#aac4d7" />
        </linearGradient>
        <radialGradient id={`${id}-fan-well`} cx=".4" cy=".4" r=".6">
          <stop stopColor="#204863" />
          <stop offset="1" stopColor="#061c2d" />
        </radialGradient>
        <linearGradient id={`${id}-blade`} x2=".85" y2=".85">
          <stop stopColor="#d3eaf4" />
          <stop offset=".3" stopColor="#81afc6" />
          <stop offset=".7" stopColor="#426d89" />
          <stop offset="1" stopColor="#17384f" />
        </linearGradient>
        <radialGradient id={`${id}-shade`}>
          <stop stopColor="#010e20" stopOpacity=".64" />
          <stop offset="1" stopColor="#010e20" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="273" cy="164" rx="86" ry="10" fill={paint("shade")} />
      <ellipse cx="117" cy="74" rx="113" ry="23" transform="rotate(-4 117 74)" fill={paint("shade")} />
      {/* Twin insulated line set, with exposed copper at the two bends. */}
      <g strokeLinecap="round" strokeLinejoin="round">
        {["M197 42l84-6q28-2 28 24v24", "M197 51l82-6q21-2 21 17v22"].map(pipe => (
          <g key={pipe}>
            <path d={pipe} stroke="#041b2d" strokeWidth="8" />
            <path d={pipe} stroke="#b65c39" strokeWidth="5.5" />
            <path d={pipe} stroke="#f59d6c" strokeWidth="3.3" transform="translate(-.3 -.7)" />
            <path d={pipe} stroke="#ffe0ad" strokeWidth="1.1" transform="translate(-.65 -1.5)" />
          </g>
        ))}
        <path d="M253 36l1 14" stroke="#304958" strokeWidth="7" />
        <path d="M252 36l1 14" stroke="#b6c4ce" strokeWidth="3" />
      </g>

      <g fill={paint("air")}>
        <path opacity=".36" d="M36 75l150-11c17 44-15 69 1 98L5 164C2 131 42 108 36 75Z" />
        <path opacity=".47" d="M54 74l24-2c2 42-49 57-47 95H11c6-40 48-57 43-93Zm53-3 27-2c12 47-42 68-34 105H61c3-51 53-56 46-103Zm53-4 18-2c17 46-16 66-4 101h-29c-4-36 32-63 15-99Z" />
      </g>
      {airPaths.map((d, index) => (
        <g key={d} strokeLinecap="round">
          <path d={d} stroke={paint("air")} strokeWidth="1.65" />
          <path className="wd-art-flow" d={d} stroke="#a2fff5" strokeWidth="1.65" opacity=".8"
            pathLength="100" strokeDasharray="9 41" style={{ animationDelay: `-${index * .37}s` }} />
        </g>
      ))}

      {/* Wall unit. Both front and discharge blades follow the same shallow perspective. */}
      <g transform="matrix(1 -.072 0 1 11 28)">
        <path d="M4 3 19-5q3-2 8-2h167q10 0 11 9v35q0 9-6 13l-15 8L9 54Z" fill={paint("side")} />
        <path d="M4 3 19-5q3-2 8-2h167q6 0 9 4l-17 8Z" fill={paint("edge")} />
        <path d="m21-2 6-2h151l-6 2Z" fill="#728da3" opacity=".8" />
        <path d="M190 10v31q0 7-5 12l-4 4H12Q3 57 2 44L0 14Q0 1 10 1h169q10 0 11 9Z" fill={paint("edge")} />
        <path d="M186 3q5 3 5 10v28q0 9-5 13m13-53v34" stroke="#385574" strokeOpacity=".62" strokeWidth="1.1" />
        <path d="M10 36h171l-4 13q-1 4-6 4H19q-4 0-5-4Z" fill={paint("outlet")} />
        <path d="M15 44h162M17 48h158" stroke="#7197ac" strokeWidth=".8" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${21 + i * 13.4} 41l2 10h2l-1-10`} fill="#072339" />)}
        <path d="M8 1h172q8 0 8 10v19l-2 8q-1 3-5 3H9q-5 0-6-4L1 28 0 11Q0 1 8 1Z"
          fill={paint("porcelain")} stroke="#f6fdff" strokeWidth="1.1" />
        <path d="M9 35q88 3 172 0" stroke="#fff" strokeWidth=".9" />
        <path d="M12 40h168" stroke="#7195ad" strokeWidth="1.2" />
        <path d="M12 51h163l-5 8H19q-4 0-5-3Z" fill={paint("edge")} stroke="#a0cedc" strokeWidth=".7" />
        <path d="M14 52h159" stroke="#fff" strokeWidth="1.5" />
        <path d="M20 59h149" stroke="#62f6ed" strokeOpacity=".9" />
        <rect x="155" y="27" width="18" height="4" rx="2" fill="#84a1b5" />
        <path d="M159 29h5" stroke="#65fff1" strokeWidth="2" strokeLinecap="round" />
        <circle cx="169" cy="29" r=".9" fill="#183c51" />
      </g>

      {/* Outdoor unit. The blades turn behind the fixed concentric safety grille. */}
      <g transform="matrix(1 -.047 0 1 211 78)">
        <path d="M4 85h21v6H2v-3Zm81 0h22v6H83v-3Z" fill="#7fa3bc" stroke="#38576d" />
        <path d="M4 87h20m62 0h20" stroke="#e6f4fb" strokeWidth="2" />
        <path d="M106 3l23-12q5-2 5 4v75q0 4-5 7l-17 9Z" fill={paint("side")} />
        <path d="M2 1l17-10q3-2 8-2h99q5 0 7 3L113 4Z" fill={paint("edge")} />
        <path d="M7 0l15-8h104" stroke="#e1eff8" />
        <path d="M119 5v70l10-6V0Z" fill="#42627c" />
        {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M119 ${7 + 4.8 * i}l10-5`} stroke="#a4bdce" strokeWidth="1.65" />)}
        <rect width="114" height="86" rx="5.5" fill={paint("metal")} stroke="#edf9ff" />
        <path d="M88 1v84m23-81v78" stroke="#97afc0" />
        <path d="M89 1v84" stroke="#fff" />
        <rect x="93" y="12" width="13" height="6" rx="1.5" fill="#35657c" />
        <path d="M95 15h6" stroke="#63e6d9" strokeWidth="1.6" />
        <path d="M94 61h11m-11 4h11m-11 4h11m-11 4h11" stroke="#68879f" strokeWidth="1.65" strokeLinecap="round" />
        {[5, 82].map(y => <path key={y} d={`M5 ${y}h.1m78 0h.1m24 0h.1`} stroke="#6d8b9f" strokeWidth="2" strokeLinecap="round" />)}
        <g transform="translate(44 43)">
          <circle r="39" fill="#7494a7" stroke="#fff" strokeWidth="1.6" />
          <circle r="36.8" fill={paint("fan-well")} stroke="#3a5b74" strokeWidth="1.3" />
          <g className="wd-art-fan">
            {[0, 120, 240].map(angle => (
              <g key={angle} transform={`rotate(${angle})`}>
                <path d="M-5-4Q-4-25-18-28C-6-39 17-34 23-22 26-15 11-6 4-1Z" fill={paint("blade")} />
                <path d="M-17-28Q-4-25-5-4M-16-29Q2-38 17-28" stroke="#d4f1ff" strokeWidth="1.1" opacity=".8" />
              </g>
            ))}
          </g>
          <g stroke="#c8e3f0" strokeOpacity=".7" strokeWidth=".85">
            {[11, 16, 21, 26, 31, 35].map(r => <circle key={r} r={r} />)}
            {[0, 45, 90, 135].map(angle => <path key={angle} d="M0-37V37" transform={`rotate(${angle})`} />)}
          </g>
          <circle r="8" fill={paint("side")} stroke="#f1fbff" strokeWidth="1.4" />
          <circle r="5.6" fill={paint("metal")} />
        </g>
      </g>
    </svg>
  );
}
