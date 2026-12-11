import type { Hackathon } from "@core/types/hackathon";
import { Button } from "@ui/components/client";
import { Body, Display } from "@ui/components/server";
import Image from "next/image";
import Link from "next/link";

export function HackathonCarouselBanner({
  hackathon,
}: {
  hackathon: Hackathon;
}) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#c8f2ff] text-[#12364b]">
      <Image
        src="/banner/hackathon/hackathon-banner-desktop.svg"
        alt=""
        fill
        sizes="(max-width: 768px) 100vw, 1200px"
        className="object-cover"
      />
      <div className="relative z-10 flex h-full items-center justify-between gap-4 px-5 py-4 md:py-8 md:pl-12 md:pr-20 xl:pl-28 xl:pr-40">
        <div className="min-w-0">
          <Body
            size="l"
            className="mb-1 text-[12px] font-bold leading-none tracking-[0.16em] text-[#1687b5] md:mb-3 md:text-[16px]"
          >
            {hackathon.held_year}년 {hackathon.held_semester}학기
          </Body>
          <Display
            size="s"
            className="truncate text-[22px] leading-tight text-[#12364b] md:text-[40px]"
          >
            {hackathon.title}
          </Display>
          <p className="mt-3 hidden max-w-2xl text-2xl leading-snug text-[#315c70] md:line-clamp-2 md:block">
            아이디어를 팀 프로젝트로 완성하는 하루
          </p>
        </div>
        <Link href="/hackathon" className="shrink-0">
          <Button
            variant="secondary"
            className="!min-h-[40px] px-4 md:!min-h-[52px]"
          >
            자세히 보기
          </Button>
        </Link>
      </div>
    </div>
  );
}
