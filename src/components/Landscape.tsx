export function Landscape() {
  return (
    <svg
      className="landscape"
      aria-hidden="true"
      viewBox="0 0 420 230"
      preserveAspectRatio="xMaxYMax meet"
    >
      <defs>
        <linearGradient id="ridge" x2="1" y2=".45">
          <stop stopColor="#287966" />
          <stop offset="1" stopColor="#8abf87" />
        </linearGradient>
        <linearGradient id="hill" x2="1" y2="0">
          <stop stopColor="#1b725d" />
          <stop offset="1" stopColor="#48a077" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".5" stopColor="white" />
        </linearGradient>
        <mask id="scene">
          <rect width="420" height="230" fill="url(#fade)" />
        </mask>
        <g id="tree">
          <path d="M0 0l-6 16h3l-6 12h4l-6 12h22L5 28h4L3 16h3Z" />
          <path stroke="currentColor" strokeWidth="2" d="M0 39v6" />
        </g>
        <path
          id="spark"
          d="M0-6Q0 0 5 0Q0 0 0 6Q0 0-5 0Q0 0 0-6"
          fill="#fff7bc"
        />
      </defs>
      <g mask="url(#scene)">
        <circle cx="318" cy="96" r="61" fill="#d5ed9d" opacity=".08" />
        <circle cx="318" cy="96" r="47" fill="#d5ed9d" opacity=".12" />
        <circle cx="318" cy="96" r="34" fill="#ffdf91" />
        <use href="#spark" x="214" y="78" />
        <use href="#spark" x="382" y="46" />
        <use href="#spark" x="268" y="29" />
        <g fill="#e6f6bf">
          <circle cx="185" cy="52" r="1.8" />
          <circle cx="361" cy="72" r="1.5" />
          <circle cx="241" cy="63" r="1.4" />
          <circle cx="295" cy="44" r="1" />
        </g>
        <path
          d="M114 152Q183 138 206 118T262 105Q310 138 368 98T440 72V240H114"
          fill="url(#ridge)"
        />
        <path
          d="M0 160 Q140 90 260 150 Q305 178 421 109V235H0"
          fill="#2f876b"
        />
        <path
          d="M88 230Q179 186 245 166Q341 127 421 141V236H88"
          fill="#94c782"
        />
        <path d="M60 162Q180 120 311 191L420 230H60" fill="url(#hill)" />
        <path
          d="M260 230Q245 209 300 193T324 171Q305 160 345 151Q318 161 339 171Q357 183 327 195T301 230Z"
          fill="#d9e79e"
        />
        <g color="#135043" fill="currentColor">
          <use href="#tree" transform="translate(353 101) scale(1.1)" />
          <use href="#tree" transform="translate(371 115) scale(.8)" />
          <path d="M0 225Q127 142 250 230M300 230Q363 151 425 153V235H0Z" />
          <use href="#tree" transform="translate(392 94) scale(1.8)" />
          <use href="#tree" transform="translate(364 135) scale(1.2)" />
          <use href="#tree" transform="translate(188 155) scale(1.3)" />
          <use href="#tree" transform="translate(210 174) scale(1)" />
        </g>
        <path
          d="M230 87q7-2 11 5q2-7 9-8m3-14q5 0 7 4q2-5 6-6"
          stroke="#c9e4c1"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}
