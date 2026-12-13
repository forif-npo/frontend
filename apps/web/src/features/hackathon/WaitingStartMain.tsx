import type { Hackathon, Participant } from "@core/types/hackathon";
import { Heading } from "@ui/components/server";
import { InfoRow, Panel, PanelHeader } from "./shared";

export function WaitingStartMain({
  hackathon,
  participant,
}: {
  hackathon: Hackathon;
  participant: Participant | null;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_320px]">
      <Panel>
        <PanelHeader
          eyebrow="모집 마감"
          title="운영진이 참가자를 확인하고 팀을 편성하고 있습니다"
        />
        <p className="text-body-m text-text-subtle mt-2">
          팀 편성이 확정되면 대회 시작 후 팀과 팀원을 확인할 수 있습니다.
        </p>
        {participant && (
          <div className="bg-surface-gray-subtler rounded-2 mt-5 p-4">
            <p className="text-text-basic text-label-s font-bold">내 신청</p>
            <p className="text-text-subtle text-body-s mt-1">
              {participant.competition_type === "IDEATHON"
                ? "아이디어톤"
                : "해커톤"}
              {participant.independent_team
                ? " · 별도 팀 참가"
                : " · 소속 스터디 참가"}
            </p>
            {participant.preferred_teammates && (
              <p className="text-text-subtle text-body-s mt-2 whitespace-pre-wrap">
                {participant.preferred_teammates}
              </p>
            )}
          </div>
        )}
      </Panel>

      <Panel>
        <Heading size="xxs" className="text-text-basic mb-2">
          일정
        </Heading>
        <InfoRow
          label="참가 신청"
          value={participant ? "신청 완료" : "모집 마감"}
        />
        <InfoRow
          label="대회 시작"
          value={hackathon.starts_at.replace("T", " ").slice(0, 16)}
        />
        <InfoRow label="팀 편성" value="운영진 편성 중" />
      </Panel>
    </section>
  );
}
