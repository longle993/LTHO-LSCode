import type { CSSProperties } from "react";
import logo from "../../../../assets/logo2.png";
import "./christmasDecor.css";

export function StudioLogo({ christmas, compact = false }: { christmas: boolean; compact?: boolean }) {
  return <span className="studio-logo" aria-hidden="true">
    <img className={compact ? "brand-mark app-logo" : "app-logo"} src={logo} alt="" />
    {christmas && <span className="christmas-hat" />}
  </span>;
}

const lightColors = ["#ff6986", "#6bffe1", "#fff4a6", "#ac9bff", "#e6fbff"];

export function ChristmasLights() {
  return <span className="christmas-lights" aria-hidden="true">
    {Array.from({ length: 20 }, (_, index) => <i key={index} style={{
      color: lightColors[index % lightColors.length],
      marginTop: index % 2 ? 2 : 0,
    }} />)}
  </span>;
}

export function ChristmasSnow({ compact = false }: { compact?: boolean }) {
  return <span className="christmas-snow" aria-hidden="true">
    {Array.from({ length: compact ? 12 : 26 }, (_, index) => <i key={index} style={{
      left: `${(index * 37 + 3) % 100}%`,
      "--flake-size": `${2 + index % 5}px`,
      "--flake-drift": `${index % 2 ? 26 : -18}px`,
      animationDuration: `${compact ? 4 + index % 5 : 8 + index % 8}s`,
      animationDelay: `${-index * .63}s`,
    } as CSSProperties} />)}
  </span>;
}

export function ChristmasScene() {
  return <span className="christmas-scene" aria-hidden="true">
    <span className="christmas-crystals">❄︎ <span>❅</span> ❄︎</span>
    <span className="christmas-tree"><i /><i /><i /><b /><em /></span>
    <span className="christmas-snowman"><i /><b /><em /></span>
  </span>;
}

const houses = ["#b74b63", "#387d9f", "#bd6555", "#3a8678"];

export function ChristmasStatusScene({ animate }: { animate: boolean }) {
  return <span className={`christmas-status-scene${animate ? " christmas-status-moving" : ""}`} aria-hidden="true">
    <span className="christmas-village">
      {houses.map(color => <svg key={color} viewBox="0 0 24 20" style={{ color }}>
        <path fill="currentColor" d="M4 8h16v11H4zM15 1h3v5h-3z" />
        <path fill="#5b526d" d="m1 10 11-9 11 9-2 2-9-7-9 7z" />
        <path fill="#f9fcff" d="m1 9 11-9 11 9-2 1-9-7-9 7z" />
        <path fill="#ffde83" d="M6 12h4v4H6zM14 11h4v4h-4z" />
        <path fill="#fff4d0" d="M11 15h2v4h-2z" />
        <path stroke="#fff" d="M2 19.5h20" />
      </svg>)}
    </span>
    <svg className="christmas-sleigh" viewBox="0 0 108 24">
      <path fill="none" stroke="#8b2945" strokeWidth="1.6" strokeLinecap="round" d="M3 19q2 4 9 4h23q7 0 8-4M13 18l-1 4m16-5 2 5M33 11l26 1m8 0 23 0" />
      <path fill="#c8274c" d="M4 9h6l3 5h13q6 0 9-7h4q-2 11-9 12H13Q6 18 4 9" />
      <path fill="#ae2345" d="M12 14V9h9l3 5z" />
      <circle fill="#ffe4c6" cx="20" cy="7" r="3" />
      <path fill="#df2c4e" d="m16 6 2-5 5 2 2 3z" />
      <path stroke="#fff" strokeWidth="1.5" strokeLinecap="round" d="m16 6 8 1m-2 2 2 1" />
      {[43, 73].map(offset => <g key={offset} transform={`translate(${offset} 0)`}>
        <path fill="#784834" d="M3 12c1-3 8-4 15-2l4-5 6 1 2 3-6 2-3 5H7c-4 0-6-2-4-4z" />
        <path fill="none" stroke="#784834" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
          d="m7 14-3 5-3 1m10-5 4 4-2 2m6-6 2 4 5 1m-2-14-3-3V1m2 3 3-2V0m-6 3-3-1" />
        <circle fill="#ec5563" cx="29" cy="9" r="1.15" />
      </g>)}
    </svg>
  </span>;
}
