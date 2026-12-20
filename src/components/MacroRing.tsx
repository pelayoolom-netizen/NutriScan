import React from 'react';

interface Segment {
  value: number;
  color: string;
}

interface MacroRingProps {
  size?: number;
  strokeWidth?: number;
  segments?: Segment[];
  progress?: number;
  color?: string;
  children?: React.ReactNode;
}

/**
 * Minimalist circular visualization inspired by Cal AI.
 * Supports either a single progress arc or a proportional multi-macro ring.
 */
export const MacroRing: React.FC<MacroRingProps> = ({
  size = 112,
  strokeWidth = 9,
  segments,
  progress = 0,
  color = '#111113',
  children,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const totalSeg = segments
    ? segments.reduce((sum, s) => sum + Math.max(0, s.value), 0)
    : 0;

  let cumulativeOffset = 0;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-[#EFEEEA] dark:text-[#26262C]"
        />
        {segments && totalSeg > 0 ? (
          segments.map((seg, i) => {
            const val = Math.max(0, seg.value);
            if (val <= 0) return null;
            const frac = val / totalSeg;
            const dash = Math.max(0, frac * circumference - (segments.filter((s) => s.value > 0).length > 1 ? 3 : 0));
            const offset = -cumulativeOffset;
            cumulativeOffset += frac * circumference;
            return (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                className="transition-all duration-300"
              />
            );
          })
        ) : !segments ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - Math.max(0, Math.min(1, progress)))}
            className="transition-all duration-300"
          />
        ) : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
};
