import type { CategoryId } from "../types";
import { CATEGORY_SHORT_LABELS } from "../utils/format";

interface ArticleCoverArtProps {
  category: CategoryId;
  accentTone?: string;
}

const TONE_MAP: Record<string, { bg: string; stroke: string; text: string }> = {
  teal: {
    bg: "bg-[#EFF8F7] dark:bg-[#0F1B1B]",
    stroke: "#14827C",
    text: "text-[#14827C] dark:text-[#3BD1C9]",
  },
  magenta: {
    bg: "bg-[#FBF2F6] dark:bg-[#1D1017]",
    stroke: "#B1005D",
    text: "text-[#B1005D] dark:text-[#F07AB4]",
  },
  slate: {
    bg: "bg-[#F1F3F5] dark:bg-[#15191E]",
    stroke: "#374151",
    text: "text-[#374151] dark:text-[#CBD5E1]",
  },
  umber: {
    bg: "bg-[#F4F1EC] dark:bg-[#1C1916]",
    stroke: "#6B4F3B",
    text: "text-[#6B4F3B] dark:text-[#D6BFA9]",
  },
};

export function ArticleCoverArt({ category, accentTone = "teal" }: ArticleCoverArtProps) {
  const defaultTone =
    category === "editorial" ||
    category === "quarterly-archive" ||
    category === "success-story" ||
    category === "caricature"
      ? "magenta"
      : category === "personal-growth"
        ? "umber"
        : category === "management"
          ? "slate"
          : "teal";

  const palette = TONE_MAP[accentTone] ?? TONE_MAP[defaultTone];

  return (
    <div className={`relative w-full h-full overflow-hidden ${palette.bg} flex items-end justify-between p-5`}>
      <svg
        viewBox="0 0 280 180"
        className="absolute inset-0 w-full h-full opacity-[0.24]"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {category === "datacenter-network" ? (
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
        ) : category === "caricature" ? (
          <>
            <circle cx="140" cy="76" r="42" fill="none" stroke={palette.stroke} strokeWidth="1.6" />
            <circle cx="124" cy="68" r="4" fill={palette.stroke} />
            <circle cx="156" cy="68" r="4" fill={palette.stroke} />
            <path d="M120 92 Q140 108 162 88" fill="none" stroke={palette.stroke} strokeWidth="1.6" />
            <path d="M180 42 L222 24 L236 52 L192 66 Z" fill="none" stroke={palette.stroke} strokeWidth="1.3" />
          </>
        ) : category === "entertainment" ? (
          <>
            <rect x="48" y="34" width="184" height="112" rx="14" fill="none" stroke={palette.stroke} strokeWidth="1.5" />
            <polygon points="124,68 124,112 164,90" fill="none" stroke={palette.stroke} strokeWidth="1.6" />
          </>
        ) : category === "quarterly-archive" ? (
          <>
            <rect x="64" y="34" width="120" height="118" rx="4" fill="none" stroke={palette.stroke} strokeWidth="1.2" opacity="0.55" />
            <rect x="82" y="24" width="120" height="118" rx="4" fill="none" stroke={palette.stroke} strokeWidth="1.35" opacity="0.8" />
            <rect x="100" y="16" width="120" height="118" rx="4" fill="none" stroke={palette.stroke} strokeWidth="1.6" />
            <line x1="116" y1="42" x2="204" y2="42" stroke={palette.stroke} strokeWidth="1.4" />
            <line x1="116" y1="62" x2="188" y2="62" stroke={palette.stroke} strokeWidth="1" />
            <line x1="116" y1="80" x2="196" y2="80" stroke={palette.stroke} strokeWidth="1" />
          </>
        ) : category === "editorial" ? (
          <>
            <line x1="40" y1="42" x2="240" y2="42" stroke={palette.stroke} strokeWidth="1.5" />
            <line x1="40" y1="68" x2="205" y2="68" stroke={palette.stroke} strokeWidth="1.1" />
            <line x1="40" y1="94" x2="225" y2="94" stroke={palette.stroke} strokeWidth="1.1" />
            <line x1="40" y1="120" x2="175" y2="120" stroke={palette.stroke} strokeWidth="1.1" />
            <circle cx="222" cy="126" r="14" fill="none" stroke={palette.stroke} strokeWidth="1.4" />
          </>
        ) : category === "world-tech" || category === "iran-tech" ? (
          <>
            <circle cx="140" cy="90" r="64" fill="none" stroke={palette.stroke} strokeWidth="1.2" />
            <ellipse cx="140" cy="90" rx="30" ry="64" fill="none" stroke={palette.stroke} strokeWidth="1.1" />
            <line x1="76" y1="90" x2="204" y2="90" stroke={palette.stroke} strokeWidth="1" />
            <line x1="88" y1="60" x2="192" y2="60" stroke={palette.stroke} strokeWidth="0.9" />
            <line x1="88" y1="120" x2="192" y2="120" stroke={palette.stroke} strokeWidth="0.9" />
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

      <span className={`relative z-10 text-xs font-bold ${palette.text}`}>
        {CATEGORY_SHORT_LABELS[category] ?? "ویراگستر"}
      </span>
      <span className="relative z-10 text-[10px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
        VIRAGOSTAR
      </span>
    </div>
  );
}
