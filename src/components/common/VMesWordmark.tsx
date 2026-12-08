import React, { useId } from "react";
import "./VMesWordmark.css";

interface VMesWordmarkProps {
  variant?: "light" | "dark";
  size?: "lg" | "sm";
  className?: string;
}

export const VMesWordmark: React.FC<VMesWordmarkProps> = ({
  variant = "light",
  size = "lg",
  className = "",
}) => {
  const uid = useId();
  const vGradId = `${uid}-v`;
  const textGradId = `${uid}-text`;
  const textFill = variant === "light" ? `url(#${textGradId})` : "#ffffff";

  return (
    <div
      className={`vg-vmes-wordmark vg-vmes-wordmark--${variant} vg-vmes-wordmark--${size} ${className}`.trim()}
      aria-label="V-QLSX"
      role="img"
    >
      <svg
        className="vg-vmes-svg"
        viewBox="0 0 218 54"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={vGradId}
            gradientUnits="userSpaceOnUse"
            x1="2"
            y1="4"
            x2="42"
            y2="49"
          >
            <stop offset="0%" stopColor="#ff850a" />
            <stop offset="48%" stopColor="#ff4908" />
            <stop offset="100%" stopColor="#ee1d00" />
          </linearGradient>
          <linearGradient
            id={textGradId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="10"
            x2="0"
            y2="49"
          >
            <stop offset="0%" stopColor="#10458f" />
            <stop offset="60%" stopColor="#09306e" />
            <stop offset="100%" stopColor="#06214f" />
          </linearGradient>
        </defs>

        <path
          className="vg-vmes-v"
          d="M 2 6.5 L 16.5 6.5 L 20.5 32.5 L 34.5 9.5 C 36.8 5.6 39.8 3.5 45 3.5 L 62 3.5 C 57 7.6 52 9.8 47.2 11.4 C 44.2 12.4 42.6 14 40.6 17 L 23.5 45.5 C 21.8 48 19.6 49 16.2 49 L 11.8 49 C 9.2 49 7.6 47.4 7.2 44.8 Z"
          fill={`url(#${vGradId})`}
        />

        <g transform="translate(8, 0) skewX(-12)" className="vg-vmes-letters">
          <rect x="42" y="26" width="13.5" height="6.5" rx="1.2" fill={textFill} />
          <path
            fillRule="evenodd"
            fill={textFill}
            d="M 74 10 H 86 A 11 11 0 0 1 97 21 V 36 A 11 11 0 0 1 86 47 H 74 A 11 11 0 0 1 63 36 V 21 A 11 11 0 0 1 74 10 Z M 75.5 18.5 H 84.5 A 4 4 0 0 1 88.5 22.5 V 34.5 A 4 4 0 0 1 84.5 38.5 H 75.5 A 4 4 0 0 1 71.5 34.5 V 22.5 A 4 4 0 0 1 75.5 18.5 Z"
          />
          <path fill={textFill} d="M 80 34.5 L 86.5 31.5 L 100.5 47.5 L 93.5 51 Z" />
          <path fill={textFill} d="M 104 10 H 112.5 V 38.5 H 131 V 47 H 104 Z" />
          <path
            fill="none"
            stroke={textFill}
            strokeWidth="8.5"
            strokeLinecap="butt"
            strokeLinejoin="round"
            d="M 166.5 14.25 H 146.5 A 6.25 6.25 0 0 0 140.25 20.5 V 22.25 A 6.25 6.25 0 0 0 146.5 28.5 H 157.5 A 6.25 6.25 0 0 1 163.75 34.75 V 36.5 A 6.25 6.25 0 0 1 157.5 42.75 H 136"
          />
          <path
            fill={textFill}
            d="M 173 10 H 182.5 L 207 47 H 197.5 Z M 197.5 10 H 207 L 182.5 47 H 173 Z"
          />
        </g>
      </svg>
    </div>
  );
};
