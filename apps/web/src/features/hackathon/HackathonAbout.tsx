import { Body, Heading, Label } from "@ui/components/server";
import { MarkdownContent } from "@/components/MarkdownContent";

const STEPS = [
  { num: 1, title: "참가 신청", desc: "현재 학기 부원 누구나" },
  { num: 2, title: "팀 구성", desc: "스터디, 개별 참가 가능" },
  { num: 3, title: "개발 및 제출", desc: "12시간 집중 개발" },
  { num: 4, title: "상호 평가", desc: "참가자 투표로 심사" },
  { num: 5, title: "수상 및 아카이브", desc: "결과물 보존" },
];

/**
 * 해커톤 소개 콘텐츠 (설명 + 진행 방식)
 *
 * 해커톤 메인(/hackathon)의 타이머 아래, 그리고 진행중인 해커톤이 없을 때의
 * 안내 화면에서 공통으로 사용한다. 설명이 없으면 기본 소개 문구를 표시한다.
 */
export function HackathonAbout({ description }: { description?: string }) {
  const renderedDescription = description?.trim();

  return (
    <div className="flex flex-col gap-8">
      {/* 소개 */}
      <section className="rounded-3 border-primary-20 from-primary-5 to-primary-5 via-surface-white relative overflow-hidden border bg-gradient-to-br p-8 sm:p-12">
        <div className="bg-primary-10 absolute right-0 top-0 h-72 w-72 -translate-y-1/2 translate-x-1/3 rounded-full opacity-50 blur-3xl" />
        <div className="relative z-10 w-full min-w-0">
          <Label
            size="xs"
            className="text-text-primary mb-3 block font-bold uppercase tracking-[0.15em]"
          >
            FORIF Hackathon
          </Label>
          <Heading size="l" className="text-text-basic mb-4">
            아이디어를 나누고, 가능성을 펼치는 시간
          </Heading>
          {renderedDescription ? (
            <div className="text-text-subtle w-full min-w-0">
              <MarkdownContent content={renderedDescription} />
            </div>
          ) : (
            <Body size="m" className="text-text-subtle w-full">
              FORIF 해커톤은 학기 중 쌓은 기술과 관심사를 바탕으로 팀을 꾸려,
              <br />
              짧은 시간 안에 기획, 개발 및 결과물 발표까지 경험하는 행사입니다.
            </Body>
          )}
        </div>
      </section>

      {/* 진행 방식 */}
      <section className="rounded-3 border-border-gray-light bg-surface-white border p-8 shadow-sm">
        <Heading size="s" className="text-text-basic mb-6">
          진행 방식
        </Heading>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((step) => (
            <div
              key={step.num}
              className="bg-surface-gray-subtler border-border-gray-light rounded-3 hover:border-border-primary hover:bg-surface-primary-subtler group flex flex-col gap-3 border p-5 transition-all"
            >
              <span className="bg-button-primary-fill text-text-inverse-static text-label-xs inline-flex h-8 w-8 items-center justify-center rounded-full font-extrabold">
                {step.num}
              </span>
              <Label size="s" className="text-text-basic font-bold">
                {step.title}
              </Label>
              <Body size="s" className="text-text-subtle">
                {step.desc}
              </Body>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
