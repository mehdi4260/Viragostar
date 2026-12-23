interface BookCoverArtProps {
  title: string;
  subtitle?: string;
  edition?: string;
  variant?: "blue" | "slate" | "umber" | "forest" | "ink";
  compact?: boolean;
}

const VARIANT_CLASSES: Record<NonNullable<BookCoverArtProps["variant"]>, { bg: string; spine: string; text: string; line: string }> = {
  blue: {
    bg: "from-[#1A365D] to-[#13294B]",
    spine: "bg-[#0F203A]",
    text: "text-[#F1F5F9]",
    line: "border-[#93B4E8]/30",
  },
  slate: {
    bg: "from-[#2B333E] to-[#1B2129]",
    spine: "bg-[#14181E]",
    text: "text-[#ECEFF4]",
    line: "border-[#CBD5E1]/25",
  },
  umber: {
    bg: "from-[#4A3B32] to-[#32261F]",
    spine: "bg-[#241B15]",
    text: "text-[#F7EFE8]",
    line: "border-[#E5D3C3]/25",
  },
  forest: {
    bg: "from-[#233B34] to-[#162722]",
    spine: "bg-[#0F1C18]",
    text: "text-[#ECF3F0]",
    line: "border-[#B5D2C7]/25",
  },
  ink: {
    bg: "from-[#19191B] to-[#0D0D0F]",
    spine: "bg-[#050506]",
    text: "text-[#F5F5F4]",
    line: "border-[#D6D3D1]/25",
  },
};

export function BookCoverArt({
  title,
  subtitle,
  edition,
  variant = "slate",
  compact = false,
}: BookCoverArtProps) {
  const theme = VARIANT_CLASSES[variant];

  return (
    <div className="w-full h-full flex items-center justify-center bg-[#EFECE6] dark:bg-[#1A1D24] p-6">
      <div
        className={`relative w-[72%] max-w-[210px] aspect-[3/4] rounded-l-[3px] rounded-r-[6px] bg-gradient-to-br ${theme.bg} ${theme.text} shadow-[12px_18px_32px_rgba(0,0,0,0.22)] flex flex-col justify-between overflow-hidden transition-transform duration-300 group-hover:-translate-y-1`}
      >
        <div className={`absolute top-0 bottom-0 right-0 w-3 ${theme.spine} opacity-80`} aria-hidden="true" />
        <div className={`relative z-10 h-full flex flex-col justify-between ${compact ? "p-3.5 pr-5" : "p-5 pr-6"}`}>
          <div className={`border-b ${theme.line} pb-2 flex items-center justify-between text-[10px] opacity-80`}>
            <span className="tracking-normal">ویراگستر</span>
            {edition && <span className="truncate max-w-[90px]">{edition}</span>}
          </div>

          <div className="my-auto py-3">
            <h4 className={`font-bold leading-[1.45] ${compact ? "text-xs" : "text-[15px]"}`}>
              {title}
            </h4>
            {subtitle && !compact && (
              <p className="mt-2 text-[10px] leading-relaxed opacity-75">
                {subtitle}
              </p>
            )}
          </div>

          <div className={`border-t ${theme.line} pt-2 flex items-center justify-between`}>
            <svg viewBox="0 0 48 10" className="w-10 h-2.5 opacity-60" aria-hidden="true">
              <line x1="0" y1="2" x2="48" y2="2" stroke="currentColor" strokeWidth="1" />
              <line x1="0" y1="6" x2="32" y2="6" stroke="currentColor" strokeWidth="1" />
            </svg>
            <span className="text-[9px] opacity-70">چاپ نخست</span>
          </div>
        </div>
      </div>
    </div>
  );
}
