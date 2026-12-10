import { useId, type CSSProperties } from "react";
import logo from "../../../../assets/logo2.png";
import illustration from "../../../../assets/christmas-illustration.png";
import villageImage from "../../../../assets/christmas-village.png";
import outlines from "./christmasElementOutlines.json";
import "./christmasDecor.css";

export function StudioLogo({ christmas, compact = false }: { christmas: boolean; compact?: boolean }) {
  return <span className="studio-logo" aria-hidden="true">
    <img className={compact ? "brand-mark app-logo" : "app-logo"} src={logo} alt="" />
    {christmas && <span className="christmas-hat" />}
  </span>;
}

const lightColors = ["#ff6986", "#6bffe1", "#fff4a6", "#ac9bff", "#e6fbff"];

export function ChristmasLights({ animate }: { animate: boolean }) {
  return <span className={animate ? "christmas-lights christmas-lights-moving" : "christmas-lights"} aria-hidden="true">
    {Array.from({ length: 20 }, (_, index) => <i key={index} style={{
      color: lightColors[index % lightColors.length],
      marginTop: index % 2 ? 2 : 0,
      animationDelay: `${-(index % 5) * .9}s`,
    }} />)}
  </span>;
}

export function ChristmasSnow({ animate, compact = false }: { animate: boolean; compact?: boolean }) {
  return <span className={animate ? "christmas-snow christmas-snow-moving" : "christmas-snow"} aria-hidden="true">
    {Array.from({ length: compact ? 12 : 24 }, (_, index) => <i key={index} style={{
      left: `${(index * 37 + 3) % 98}%`,
      "--flake-top": `${(index * 23 + 11) % 88}%`,
      "--flake-size": `${compact ? 5 + index % 5 : 8 + (index * 9) % 28}px`,
      "--flake-drift": `${index % 2 ? 36 : -26}px`,
      "--flake-rotation": index % 2 ? "90deg" : "-115deg",
      animationDuration: `${compact ? 5 + index % 5 : 9 + index % 7}s`,
      animationDelay: `${-index * .71}s`,
    } as CSSProperties}>{index % 3 === 0 ? "❅" : "❄︎"}</i>)}
  </span>;
}

function ArtworkPiece({ className, frame, outline, village = false }: {
  className?: string; frame: string; outline: string; village?: boolean;
}) {
  const maskId = useId();
  return <svg className={className} viewBox={frame} aria-hidden="true">
    <defs><clipPath id={maskId}><path d={outline} clipRule="evenodd" /></clipPath></defs>
    <image href={village ? villageImage : illustration} width={village ? 1200 : 900}
      height={village ? 675 : 1600} clipPath={`url(#${maskId})`} />
  </svg>;
}

export function ChristmasScene() {
  return <div className="christmas-scene" aria-hidden="true">
    <ArtworkPiece className="christmas-tree-art" frame="95 117 737 963" outline={outlines.tree} />
    <ArtworkPiece className="christmas-greeting-art" frame="277 1081 375 147" outline={outlines.greeting} />
    <ArtworkPiece className="christmas-characters-art" frame="0 1190 900 410" outline={outlines.cast} />
  </div>;
}

const houses = [
  { frame: "376 420 185 151", outline: "M490 421H509V448H527Q538 451 546 475L558 510Q559 526 547 535L546 556 387 570 383 518 377 518 411 459 424 449 490 447Z" },
  { frame: "707 442 155 113", outline: "M806 445H820V461H831L852 503 858 550 718 551 716 528 709 528 745 480 761 464 804 461Z" },
  { frame: "927 469 121 112", outline: "M974 471H986V488L1009 491 1025 513 1044 551 1036 551 1034 579 942 573 939 563 930 558 953 491 974 487Z" },
];

export function ChristmasStatusScene({ animate }: { animate: boolean }) {
  return <span className={`christmas-status-scene${animate ? " christmas-status-moving" : ""}`} aria-hidden="true">
    <span className="christmas-village">
      {houses.map(house => <ArtworkPiece key={house.frame} {...house} village />)}
    </span>
    <ArtworkPiece className="christmas-sleigh" frame="546 134 547 249" outline={outlines.sleigh} village />
  </span>;
}
