"use client";
import type { CompetitionType, Hackathon, Participant, RegisterParticipantRequest } from "@core/types/hackathon";
import { Heading } from "@ui/components/server";
import { Button, Checkbox, SelectBox, TextArea } from "@ui/components/client";
import { useState } from "react";
import { ActionConfirmModal } from "@/components/ActionConfirmModal";
import { MarkdownContent } from "@/components/MarkdownContent";
import { formatDateTime } from "./utils";
import { InfoRow, Panel } from "./shared";

interface RecruitingMainProps {
  hackathon: Hackathon;
  onRegister: (request: RegisterParticipantRequest) => Promise<void>;
  onCancelRegistration: () => Promise<void>;
  isRegistered: boolean;
  participant: Participant | null;
}

export function RecruitingMain({
  hackathon,
  onRegister,
  onCancelRegistration,
  isRegistered,
  participant,
}: RecruitingMainProps) {
  const [isRegisterConfirmOpen, setIsRegisterConfirmOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [competitionType, setCompetitionType] =
    useState<CompetitionType>("HACKATHON");
  const [independentTeam, setIndependentTeam] = useState(false);
  const [preferredTeammates, setPreferredTeammates] = useState("");
  const canSubmit = !independentTeam || preferredTeammates.trim().length > 0;
  const submitApplication = () =>
    onRegister({
      competition_type: competitionType,
      independent_team: independentTeam,
      preferred_teammates: independentTeam
        ? preferredTeammates.trim()
        : undefined,
    });

  return (
    <>
      <section className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(360px,420px)]">
        <Panel>
          <Heading size="xxs" className="text-text-basic mb-2">
            참가 안내
          </Heading>
          {hackathon.description?.trim() && (
            <div className="text-text-subtle mt-2">
              <MarkdownContent content={hackathon.description.trim()} />
            </div>
          )}
        </Panel>

        <Panel>
          <Heading size="xxs" className="text-text-basic mb-2">
            모집 기간
          </Heading>
          <InfoRow
            label="시작"
            value={formatDateTime(
              hackathon.recruit_starts_at ?? hackathon.starts_at,
            )}
          />
          <InfoRow
            label="마감"
            value={formatDateTime(
              hackathon.recruit_ends_at ?? hackathon.starts_at,
            )}
          />
          <InfoRow
            label="참가 상태"
            value={isRegistered ? "신청 완료" : "신청 가능"}
          />
          <div className="mt-5 border-t border-divider-gray-light pt-5">
            <Heading size="xxs" className="text-text-basic mb-4">
              참가 신청
            </Heading>
            {isRegistered ? (
              <div className="bg-surface-gray-subtler rounded-2 p-4">
                <p className="text-text-basic text-label-s font-bold">
                  신청 내용
                </p>
                <p className="text-text-subtle text-body-s mt-1">
                  {participant?.competition_type === "IDEATHON"
                    ? "아이디어톤"
                    : "해커톤"}
                  {participant?.independent_team
                    ? " · 별도 팀 참가"
                    : " · 소속 스터디 참가"}
                </p>
                {participant?.preferred_teammates && (
                  <p className="text-text-subtle text-body-s mt-2 whitespace-pre-wrap">
                    {participant.preferred_teammates}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <SelectBox
                  id="hackathon-competition-type"
                  title="대회 유형"
                  value={competitionType}
                  options={[
                    { value: "HACKATHON", label: "해커톤" },
                    { value: "IDEATHON", label: "아이디어톤" },
                  ]}
                  placeholder="대회 유형을 선택하세요"
                  onChange={(value) =>
                    setCompetitionType(value as CompetitionType)
                  }
                  required
                />
                <Checkbox
                  id="hackathon-independent-team"
                  label="소속 스터디가 아닌 별도 팀으로 참가"
                  checked={independentTeam}
                  onChange={setIndependentTeam}
                />
                {independentTeam && (
                  <TextArea
                    id="hackathon-preferred-teammates"
                    title="같이 하고 싶은 사람"
                    description="희망하는 팀원을 구체적으로 적어주세요. 최종 팀 편성은 운영진이 진행합니다."
                    value={preferredTeammates}
                    onChange={(event) =>
                      setPreferredTeammates(event.target.value)
                    }
                    placeholder="예: 김포립, 이하니와 함께 하고 싶어요."
                    required
                    maxLength={500}
                  />
                )}
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              {isRegistered ? (
                <>
                  <Button variant="secondary" size="medium" disabled>
                    신청 완료
                  </Button>
                  <Button
                    variant="tertiary"
                    size="medium"
                    onClick={() => setIsCancelConfirmOpen(true)}
                  >
                    신청 취소
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  size="medium"
                  disabled={!canSubmit}
                  onClick={() => setIsRegisterConfirmOpen(true)}
                >
                  참가 신청
                </Button>
              )}
            </div>
          </div>
        </Panel>
      </section>
      <ActionConfirmModal
        isOpen={isRegisterConfirmOpen}
        target="해커톤 참가 신청"
        action="신청"
        description="해커톤 참가를 신청하시겠습니까?"
        cancelLabel="닫기"
        confirmLabel="참가 신청"
        onClose={() => setIsRegisterConfirmOpen(false)}
        onConfirm={() => void submitApplication().catch(() => {})}
      />
      <ActionConfirmModal
        isOpen={isCancelConfirmOpen}
        target="해커톤 참가 신청"
        action="취소"
        description={
          "아쉬워요! 정말 해커톤 참가 신청을 취소하시겠어요?\n해커톤 미참여 시 수료증 발급이 어렵습니다."
        }
        cancelLabel="닫기"
        confirmLabel="신청 취소"
        onClose={() => setIsCancelConfirmOpen(false)}
        onConfirm={() => void onCancelRegistration().catch(() => {})}
      />
    </>
  );
}
