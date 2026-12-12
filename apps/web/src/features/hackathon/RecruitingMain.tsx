"use client";
import type { Hackathon } from "@core/types/hackathon";
import { Heading } from "@ui/components/server";
import { Button } from "@ui/components/client";
import { useState } from "react";
import { ActionConfirmModal } from "@/components/ActionConfirmModal";
import { MarkdownContent } from "@/components/MarkdownContent";
import { formatDateTime } from "./utils";
import { InfoRow, Panel } from "./shared";

interface RecruitingMainProps {
  hackathon: Hackathon;
  onRegister: () => Promise<void>;
  onCancelRegistration: () => Promise<void>;
  isRegistered: boolean;
}

export function RecruitingMain({
  hackathon,
  onRegister,
  onCancelRegistration,
  isRegistered,
}: RecruitingMainProps) {
  const [isRegisterConfirmOpen, setIsRegisterConfirmOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  return (
    <>
      <section className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_320px]">
        <Panel>
          <div className="mb-4">
            <Heading size="xxs" className="text-text-basic mb-2">
              참가 신청
            </Heading>
            <h2 className="text-heading-s-mobile sm:text-heading-s text-text-basic font-bold">
              현재 학기 활동 부원이라면 누구나 신청할 수 있습니다
            </h2>
          </div>
          {hackathon.description?.trim() && (
            <div className="text-text-subtle mt-2">
              <MarkdownContent content={hackathon.description.trim()} />
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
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
                onClick={() => setIsRegisterConfirmOpen(true)}
              >
                참가 신청
              </Button>
            )}
          </div>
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
        onConfirm={() => void onRegister().catch(() => {})}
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
