import React from "react";

export function RepoMindLogo({
  size = 32,
  showText = true,
}: {
  size?: number;
  showText?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="rm-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="33"
          height="33"
          rx="9"
          fill="#101018"
          stroke="url(#rm-grad)"
          strokeWidth="1.5"
        />
        {/* Connected repository nodes + code brackets */}
        <path
          d="M12 13L8.5 18L12 23"
          stroke="#22D3EE"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 13L27.5 18L24 23"
          stroke="#8B5CF6"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="18" y1="11" x2="18" y2="25" stroke="url(#rm-grad)" strokeWidth="1.75" />
        <circle cx="18" cy="11" r="2.3" fill="#22D3EE" />
        <circle cx="18" cy="18" r="2.6" fill="#F5F5F7" />
        <circle cx="18" cy="25" r="2.3" fill="#8B5CF6" />
      </svg>
      {showText && (
        <span className="font-bold tracking-tight text-lg text-[var(--text-primary)]">
          Repo<span className="text-[#8B5CF6]">Mind</span>
        </span>
      )}
    </div>
  );
}
