import type { Hackathon, Participant, Team } from "@core/types/hackathon";
import { Heading } from "@ui/components/server";
import { InfoRow, Panel, PanelHeader } from "./shared";

export function WaitingStartMain({
  hackathon,
  participant,
  myTeam,
}: {
  hackathon: Hackathon;
  participant: Participant | null;
  myTeam: Team | null;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_320px]">
      <Panel>
        <PanelHeader
          eyebrow={myTeam ? "내 팀" : "모집 마감"}
          title={myTeam ? myTeam.name : "운영진이 참가자를 확인하고 팀을 편성하고 있습니다"}
        />
        <p className="text-body-m text-text-subtle mt-2">
          {myTeam
            ? `팀 편성이 확정되었습니다. 팀원 ${myTeam.member_count}명과 대회 시작을 기다려주세요.`
            : "팀 편성이 확정되면 이곳에서 팀과 팀원을 확인할 수 있습니다."}
        </p>
        {myTeam && (
          <p className="text-text-subtle text-body-s mt-3">
            {myTeam.members.map((member) => member.user_name).join(", ")}
          </p>
        )}
        {participant && (
          <div className="bg-surface-gray-subtler rounded-2 mt-5 p-4">
            <p className="text-text-basic text-label-s font-bold">내 신청</p>
            <p className="text-text-subtle text-body-s mt-1">
              {participant.competition_type === "IDEATHON"
                ? "아이디어톤으로 참가"
                : "해커톤으로 참가"}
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
        <InfoRow label="팀 편성" value={myTeam ? "확정" : "운영진 편성 중"} />
      </Panel>
    </section>
  );
}
