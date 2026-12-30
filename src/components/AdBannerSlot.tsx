import { ArrowLeft, ExternalLink } from "lucide-react";
import type { AdBanner } from "../types";
import { MediaFallback } from "./MediaFallback";

interface AdBannerSlotProps {
  banner?: AdBanner;
  onNavigateInternal?: (path: string) => void;
  variant?: "teal" | "magenta";
}

export function AdBannerSlot({
  banner,
  onNavigateInternal,
  variant = "teal",
}: AdBannerSlotProps) {
  if (!banner || !banner.active) return null;

  const isExternal = /^https?:\/\//i.test(banner.linkUrl);
  const accentBar = variant === "magenta" ? "bg-[#B1005D]" : "bg-[#2DBDB6]";
  const accentText = variant === "magenta" ? "text-[#F48BBD]" : "text-[#6CEAE4]";
  const ctaClass =
    variant === "magenta"
      ? "bg-[#B1005D] text-white hover:bg-[#8E004A]"
      : "bg-[#2DBDB6] text-[#090C0E] hover:bg-[#3BD1C9]";

  const content = (
    <div className="relative rounded-xl overflow-hidden bg-[#0D1116] border border-neutral-200 dark:border-neutral-800 group min-h-[156px] sm:min-h-[172px] flex items-center">
      {banner.image && (
        <MediaFallback
          src={banner.image}
          alt={banner.title}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      )}

      {/* Measured contrast scrim for crisp RTL typography over photography */}
      <div
        className="absolute inset-0 bg-gradient-to-l from-[#090C10]/95 via-[#090C10]/82 to-[#090C10]/35"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full px-6 py-7 sm:px-9 sm:py-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="max-w-2xl text-right">
          {banner.label && (
            <div className="flex items-center gap-2 text-[11px] font-bold mb-2">
              <span className={`inline-block w-5 h-[2px] ${accentBar}`} aria-hidden="true" />
              <span className={accentText}>{banner.label}</span>
              <span aria-hidden="true" className="text-neutral-500">·</span>
              <span className="text-neutral-400">تبلیغات</span>
            </div>
          )}

          <h2 className="text-lg sm:text-xl lg:text-2xl font-extrabold text-white leading-snug text-balance">
            {banner.title}
          </h2>

          {banner.subtitle && (
            <p className="mt-1.5 text-xs sm:text-sm leading-6 text-neutral-300 line-clamp-2">
              {banner.subtitle}
            </p>
          )}
        </div>

        <span
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors self-start md:self-center ${ctaClass}`}
        >
          <span>{banner.ctaLabel || "مشاهده"}</span>
          {isExternal ? <ExternalLink className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
        </span>
      </div>
    </div>
  );

  return (
    <section
      aria-label={banner.label || "بنر تبلیغاتی"}
      className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8"
    >
      {isExternal ? (
        <a
          href={banner.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2DBDB6] rounded-xl"
        >
          {content}
        </a>
      ) : (
        <button
          type="button"
          onClick={() => onNavigateInternal?.(banner.linkUrl || "/contact")}
          className="block w-full text-right cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2DBDB6] rounded-xl"
        >
          {content}
        </button>
      )}
    </section>
  );
}
