import type { Hackathon, Submission, Team } from "@core/types/hackathon";
import type { UpdateTeamDetailsRequest } from "@core/types/hackathon";
import { Body, Heading, Label } from "@ui/components/server";
import { Button } from "@ui/components/client";
import { formatDateTime, getRemainingLabel, sortTeamMembersLeaderFirst } from "../utils";
import { InfoRow, Panel, PanelHeader } from "../shared";
import { phaseLabel, type ActiveStage } from "./types";
import { TeamDetailsEditor } from "./TeamDetailsEditor";

export function TeamWorkspacePanel({
  hackathon,
  stage,
  team,
  mySubmission,
  now,
  isLeader,
  onSubmit,
  submitting,
  onSaveDetails,
}: {
  hackathon: Hackathon;
  stage: ActiveStage;
  team: Team;
  mySubmission: Submission | null;
  now: Date;
  isLeader: boolean;
  onSubmit: () => void;
  submitting: boolean;
  onSaveDetails: (details: UpdateTeamDetailsRequest) => Promise<void>;
}) {
  const orderedMembers = sortTeamMembersLeaderFirst(team.members);
  const deadline = new Date(hackathon.ends_at);

  return (
    <Panel>
      <PanelHeader
        eyebrow="내 팀"
        title={team.name}
        count={`${team.member_count}명`}
      />
      <div className="my-4 flex flex-wrap gap-2">
        {orderedMembers.map((member) => (
          <span
            key={member.user_id}
            className="bg-surface-primary-subtler text-text-primary text-label-xs inline-flex h-7 items-center rounded-full px-3 font-semibold"
          >
            {member.user_name}
            {member.role === "LEADER" && (
              <span className="text-primary-30 ml-1">*</span>
            )}
          </span>
        ))}
      </div>

      <TeamDetailsEditor
        team={team}
        editable={isLeader && stage === "IN_PROGRESS" && now >= new Date(hackathon.starts_at) && now < deadline}
        onSave={onSaveDetails}
      />

      <div className="bg-surface-gray-subtler border-border-gray-light rounded-3 flex flex-col items-start justify-between gap-4 border p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <Label
            size="xs"
            className="text-text-primary mb-1 block font-bold uppercase tracking-[0.15em]"
          >
            결과물 제출
          </Label>
          <Heading size="xxs" className="text-text-basic">
            {mySubmission?.project_name ?? "아직 제출 전입니다"}
          </Heading>
          <Body size="s" className="text-text-subtle mt-1">
            {mySubmission?.summary ??
              "팀장이 프로젝트 정보와 발표자료를 마감 전까지 제출합니다."}
          </Body>
        </div>
        <Button
          variant="primary"
          size="medium"
          disabled={!isLeader || stage !== "IN_PROGRESS" || submitting}
          onClick={onSubmit}
        >
          {mySubmission ? "제출 수정" : "제출하기"}
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InfoRow label="현재 단계" value={phaseLabel(stage)} />
        <InfoRow label="제출 마감" value={formatDateTime(hackathon.ends_at)} />
        {stage === "IN_PROGRESS" && (
          <InfoRow label="남은 시간" value={getRemainingLabel(now, deadline)} />
        )}
      </div>
    </Panel>
  );
}
