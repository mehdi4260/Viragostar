import type { CategoryId } from "../types";
import { CATEGORY_LABELS } from "../utils/format";

interface ArticleCoverArtProps {
  category: CategoryId;
  accentTone?: string;
}

const TONE_MAP: Record<string, { bg: string; stroke: string; text: string }> = {
  cobalt: {
    bg: "bg-[#EFF7F6] dark:bg-[#101A1A]",
    stroke: "#14827C",
    text: "text-[#14827C] dark:text-[#3BD1C9]",
  },
  slate: {
    bg: "bg-[#F1F3F5] dark:bg-[#16191F]",
    stroke: "#374151",
    text: "text-[#374151] dark:text-[#CBD5E1]",
  },
  charcoal: {
    bg: "bg-[#EFEFEF] dark:bg-[#15171C]",
    stroke: "#18181B",
    text: "text-[#18181B] dark:text-[#D4D4D8]",
  },
  umber: {
    bg: "bg-[#F4F1EC] dark:bg-[#1C1916]",
    stroke: "#6B4F3B",
    text: "text-[#6B4F3B] dark:text-[#D6BFA9]",
  },
};

export function ArticleCoverArt({ category, accentTone = "cobalt" }: ArticleCoverArtProps) {
  const palette = TONE_MAP[accentTone] ?? TONE_MAP.cobalt;

  return (
    <div className={`relative w-full h-full overflow-hidden ${palette.bg} flex items-end justify-between p-5`}>
      <svg
        viewBox="0 0 280 180"
        className="absolute inset-0 w-full h-full opacity-[0.22]"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {category === "datacenter" || category === "it" ? (
          <>
            <rect x="28" y="24" width="60" height="132" fill="none" stroke={palette.stroke} strokeWidth="1.2" />
            <rect x="108" y="24" width="60" height="132" fill="none" stroke={palette.stroke} strokeWidth="1.2" />
            <rect x="188" y="24" width="60" height="132" fill="none" stroke={palette.stroke} strokeWidth="1.2" />
            {[46, 66, 86, 106, 126].map((y) => (
              <g key={y}>
                <line x1="36" y1={y} x2="80" y2={y} stroke={palette.stroke} strokeWidth="1" />
                <line x1="116" y1={y} x2="160" y2={y} stroke={palette.stroke} strokeWidth="1" />
                <line x1="196" y1={y} x2="240" y2={y} stroke={palette.stroke} strokeWidth="1" />
              </g>
            ))}
          </>
        ) : category === "ai" ? (
          <>
            <circle cx="140" cy="90" r="64" fill="none" stroke={palette.stroke} strokeWidth="1.2" />
            <circle cx="140" cy="90" r="42" fill="none" stroke={palette.stroke} strokeWidth="1.2" strokeDasharray="4 4" />
            <circle cx="140" cy="90" r="16" fill="none" stroke={palette.stroke} strokeWidth="1.5" />
            <line x1="20" y1="90" x2="260" y2="90" stroke={palette.stroke} strokeWidth="0.9" />
            <line x1="140" y1="10" x2="140" y2="170" stroke={palette.stroke} strokeWidth="0.9" />
          </>
        ) : (
          <>
            <line x1="24" y1="150" x2="256" y2="150" stroke={palette.stroke} strokeWidth="1.2" />
            <polyline
              points="28,136 84,114 132,122 186,74 248,40"
              fill="none"
              stroke={palette.stroke}
              strokeWidth="1.5"
            />
            <circle cx="186" cy="74" r="4" fill={palette.stroke} />
            <circle cx="248" cy="40" r="4" fill={palette.stroke} />
          </>
        )}
      </svg>

      <span className={`relative z-10 text-xs font-semibold ${palette.text}`}>
        پرونده {CATEGORY_LABELS[category] ?? "تحلیلی"}
      </span>
      <span className="relative z-10 text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
        VIRAGOSTAR
      </span>
    </div>
  );
}
