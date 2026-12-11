import type { Hackathon } from "@core/types/hackathon";
import { Body, Display } from "@ui/components/server";
import Image from "next/image";
import Link from "next/link";

export function HackathonCarouselBanner({
  hackathon,
}: {
  hackathon: Hackathon;
}) {
  return (
    <Link
      href="/hackathon"
      aria-label={`${hackathon.title} 해커톤 자세히 보기`}
      className="relative block h-full w-full overflow-hidden bg-[#c8f2ff] text-[#12364b]"
    >
      <Image
        src="/banner/hackathon/hackathon-banner-desktop.svg"
        alt=""
        fill
        sizes="(max-width: 768px) 100vw, 1200px"
        className="object-cover"
      />
      <div className="relative z-10 flex h-full items-center justify-between gap-3 px-5 py-4 md:px-12 md:py-8 xl:px-28">
        <div className="min-w-0">
          <Body
            size="l"
            className="mb-1 text-[12px] font-bold leading-none tracking-[0.16em] text-[#1687b5] md:mb-3 md:text-[16px]"
          >
            FORIF HACKATHON
          </Body>
          <Display
            size="s"
            className="truncate text-[22px] leading-tight text-[#12364b] md:text-[40px]"
          >
            {hackathon.title}
          </Display>
          {hackathon.description && (
            <p className="mt-3 hidden max-w-2xl text-2xl leading-snug text-[#315c70] md:line-clamp-2 md:block">
              {hackathon.description}
            </p>
          )}
        </div>
        <span className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full border border-[#8bdcf4] bg-white/90 px-4 text-sm font-semibold text-[#126b91] shadow-sm md:min-h-[52px] md:px-6 md:text-base">
          자세히 보기
        </span>
      </div>
    </Link>
  );
}
