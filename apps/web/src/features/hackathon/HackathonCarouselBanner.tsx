import type { Hackathon } from "@core/types/hackathon";
import { Button } from "@ui/components/client";
import { Body, Display } from "@ui/components/server";
import Image from "next/image";
import Link from "next/link";

function HackathonBannerLink({ className }: { className: string }) {
  return (
    <Link href="/hackathon" className={className}>
      <Button
        variant="secondary"
        size="medium"
        className="!min-h-[40px] !rounded-lg !border-[#1687b5] !bg-white px-3 text-[#12364b] shadow-sm hover:!bg-[#effaff] md:!min-h-[48px] md:px-4 [&>label]:!text-[#12364b]"
      >
        자세히 보기
      </Button>
    </Link>
  );
}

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
      <div className="relative z-10 mx-auto flex h-full w-full max-w-[2240px] items-center justify-center px-5 py-4 md:px-12 md:py-8 xl:px-20">
        <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 md:mx-auto md:w-fit md:max-w-[min(80vw,1120px)] md:grid-cols-1 md:gap-y-3">
          <div className="col-start-1 row-start-1 min-w-0">
            <Body
              size="l"
              className="mb-2 text-[11px] font-semibold leading-tight text-[#1687b5] md:mb-4 md:text-[17px] xl:text-[19px]"
            >
              {hackathon.held_year}년 {hackathon.held_semester}학기
            </Body>
            <Display
              size="s"
              className="truncate text-[21px] leading-tight text-[#12364b] md:text-[41px] xl:text-[49px]"
            >
              {hackathon.title}
            </Display>
          </div>
          <div className="col-start-1 row-start-2 mt-3 hidden w-fit max-w-full items-center gap-4 md:flex">
            <p className="w-fit whitespace-nowrap text-[19px] leading-snug text-[#315c70] xl:text-[23px]">
              아이디어를 나누고, 가능성을 펼치는 시간
            </p>
            <HackathonBannerLink className="shrink-0" />
          </div>
          <HackathonBannerLink className="col-start-2 row-start-1 shrink-0 md:hidden" />
        </div>
      </div>
    </div>
  );
}
