// Decorative landscape. It carries no station coordinates or measurement data.
export function Skyline() {
  return (
    <svg
      className="skyline"
      aria-hidden="true"
      viewBox="0 0 440 220"
      preserveAspectRatio="xMaxYMax slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#d8f4f4" />
          <stop offset=".68" stopColor="#fff6df" />
        </linearGradient>
        <linearGradient id="mist">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ridge" x2="0" y2="1">
          <stop stopColor="#83bcc0" />
          <stop offset="1" stopColor="#c7e4dc" />
        </linearGradient>
        <pattern id="windows" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="2" height="3" fill="#d2f3df" opacity=".42" />
        </pattern>
      </defs>
      <path fill="url(#sky)" d="M0 0H440V220H0Z" />
      <circle cx="327" cy="70" r="34" fill="#ffdc95" />
      <path
        d="M0 151L110 123 149 114 164 117 182 108 190 110 224 90 237 95 247 94 267 101 292 90 308 93 327 86 343 87 361 73 374 76 407 54 418 57 440 43V220H0Z"
        fill="#b6dddd"
      />
      <path
        d="M0 150L132 147 167 135 200 118 216 119 252 103 274 110 285 105 317 116 355 94 368 96 390 84 397 85 421 69 440 64V220H0Z"
        fill="url(#ridge)"
      />
      <path
        fill="#70b2b5"
        d="M0 184Q218 127 246 133L286 124 323 134 350 119 371 120 410 99 440 96V220H0Z"
      />
      <g stroke="#408e94" fill="none" strokeWidth="1.6" strokeLinecap="round">
        <path d="M245 61q6 0 8 4 2-6 9-7m6-15q4-1 7 2 2-5 7-5m-1 31q4-1 6 2 2-4 6-4" />
      </g>
      <g fill="#51979d">
        {Array.from({ length: 29 }, (_, i) => (
          <rect key={i} x={110 + i * 12} y={132 + ((i * 23) % 37)} width={10 + (i % 7)} height={85} />
        ))}
      </g>
      <g fill="#327d85">
        <path d="M205 195v-45h9v-8h12v9h5v44zM242 200v-74h21v74z" />
        <path d="M276 195v-30h4q1-14 15-15v-4h2v4q14 1 15 15h4v30zm39 0v-61h-2v-5h2l3-25 3 25h2v5h-2v61z" />
        <path d="M338 196v-71h-2v-5h2v-16h-2l10-17 10 17h-2v16h2v5h-2v71z" />
        <circle cx="346" cy="112" r="6" fill="#ecf2d9" />
        <path d="M346 108v4l3 2" fill="none" stroke="#246576" strokeWidth="1.4" />
        <path d="M374 190v-50h17v50zM398 196v-79l24-6v85z" />
        <path fill="url(#windows)" d="M243 128h19v57h-19zM399 120h22v65h-22zM340 126h12v54h-12z" />
      </g>
      <path fill="#296b73" d="M120 220l60-25 27-2 44-14 48 9 43-11 28-3 70-16v62z" />
      <g fill="#145965">
        {Array.from({ length: 44 }, (_, i) => (
          <circle
            key={i}
            cx={128 + i * 8}
            cy={219 - i * 0.82 + Math.sin(i * 0.53) * 5}
            r={8 + ((i * 13) % 10)}
          />
        ))}
      </g>
      <path fill="#145965" d="M125 220L440 180V220Z" />
      <rect width="440" height="220" fill="url(#mist)" />
    </svg>
  );
}
