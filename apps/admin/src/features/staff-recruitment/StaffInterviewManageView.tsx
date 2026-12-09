"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock } from "lucide-react";
import type { AdminStaffRecruitmentRound } from "@core/types/staff-recruitment";
import { formatStaffRecruitmentTitle } from "@core/staff-recruitment";
import { handleApiError } from "@core/utils/api-client";
import { InlineLoadingState } from "@ui/components/server";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { getReviewableStaffRecruitments, getStaffInterviewQuestions } from "./api";
import { StaffInterviewBoardSection } from "./StaffInterviewBoardSection";
import { StaffInterviewQuestionsSection } from "./StaffInterviewQuestionsSection";

function isAccessDenied(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "response" in error &&
    [401, 403].includes((error as { response?: { status?: number } }).response?.status ?? 0)
  );
}

function isForbidden(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "response" in error &&
    (error as { response?: { status?: number } }).response?.status === 403
  );
}

/**
 * 면접 관리. 회장단은 면접 질문을 정하고 보드에서 면접자를 면접 전 → 면접 완료 → 합격·불합격으로 옮긴다.
 * 열람자는 보드에서 면접자를 열어 본인 기록만 적는다.
 */
export function StaffInterviewManageView({
  recruitmentId,
  isPresidentTeam,
}: {
  recruitmentId: number;
  isPresidentTeam: boolean;
}) {
  const [round, setRound] = useState<AdminStaffRecruitmentRound | null>(null);
  const [loadError, setLoadError] = useState<{ recruitmentId: number; message: string } | null>(null);
  const [questionsVersion, setQuestionsVersion] = useState(0);
  const [presidentFeaturesEnabled, setPresidentFeaturesEnabled] = useState(isPresidentTeam);
  const accessCheckInFlight = useRef<{ recruitmentId: number; requestId: number } | null>(null);
  const accessRequestSequence = useRef(0);
  const accessDenied = useRef(false);
  const presidentAccessDenied = useRef(false);
  const activeRecruitmentId = useRef(recruitmentId);
  activeRecruitmentId.current = recruitmentId;

  useEffect(() => {
    let cancelled = false;
    let accessCheckQueued = false;
    let accessEpoch = 0;
    accessDenied.current = false;
    presidentAccessDenied.current = false;
    setPresidentFeaturesEnabled(isPresidentTeam);
    setRound(null);
    setLoadError(null);

    const checkAccess = async () => {
      if (cancelled || accessDenied.current || document.visibilityState !== "visible") return;
      if (accessCheckInFlight.current?.recruitmentId === recruitmentId) {
        accessCheckQueued = true;
        return;
      }
      const requestId = ++accessRequestSequence.current;
      const requestEpoch = accessEpoch;
      accessCheckInFlight.current = { recruitmentId, requestId };
      try {
        const rounds = await getReviewableStaffRecruitments();
        if (
          cancelled ||
          accessDenied.current ||
          requestEpoch !== accessEpoch ||
          document.visibilityState !== "visible"
        ) {
          return;
        }
        const found = rounds.find((item) => item.recruitment_id === recruitmentId) ?? null;
        if (!found) {
          accessDenied.current = true;
          setRound(null);
          setLoadError({
            recruitmentId,
            message: "모집 회차가 없거나 면접 기록을 볼 권한이 없습니다.",
          });
          return;
        }
        if (isPresidentTeam && !presidentAccessDenied.current) {
          try {
            await getStaffInterviewQuestions(recruitmentId);
          } catch (error) {
            if (isForbidden(error)) {
              presidentAccessDenied.current = true;
              setPresidentFeaturesEnabled(false);
            } else {
              throw error;
            }
          }
          if (
            cancelled ||
            accessDenied.current ||
            requestEpoch !== accessEpoch ||
            document.visibilityState !== "visible"
          ) {
            return;
          }
        }
        setLoadError(null);
        setRound(found);
      } catch (error) {
        if (
          cancelled ||
          accessDenied.current ||
          requestEpoch !== accessEpoch ||
          document.visibilityState !== "visible"
        ) {
          return;
        }
        if (isAccessDenied(error)) {
          accessDenied.current = true;
          setRound(null);
          setLoadError({
            recruitmentId,
            message: "면접 기록 열람 권한이 만료되었거나 회수되었습니다.",
          });
        } else {
          setRound(null);
          setLoadError({
            recruitmentId,
            message: await handleApiError(error),
          });
        }
      } finally {
        if (accessCheckInFlight.current?.requestId === requestId) {
          accessCheckInFlight.current = null;
        }
        if (
          accessCheckQueued &&
          !cancelled &&
          !accessDenied.current &&
          document.visibilityState === "visible"
        ) {
          accessCheckQueued = false;
          void checkAccess();
        }
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        accessEpoch += 1;
        accessCheckQueued = false;
        // 백그라운드에 있는 동안 이미 받아 둔 지원자·면접 기록을 화면 트리에서 제거한다.
        setRound(null);
        setLoadError(null);
        return;
      }
      void checkAccess();
    };

    void checkAccess();
    const intervalId = window.setInterval(() => void checkAccess(), 15_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onVisibilityChange);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onVisibilityChange);
    };
  }, [isPresidentTeam, recruitmentId]);

  const denyAccess = useCallback(() => {
    if (activeRecruitmentId.current !== recruitmentId) return;
    accessDenied.current = true;
    setRound(null);
    setLoadError({
      recruitmentId,
      message: "면접 기록 열람 권한이 만료되었거나 회수되었습니다.",
    });
  }, [recruitmentId]);

  const denyPresidentAccess = useCallback(() => {
    if (activeRecruitmentId.current !== recruitmentId) return;
    presidentAccessDenied.current = true;
    setPresidentFeaturesEnabled(false);
  }, [recruitmentId]);

  const canManageAsPresident = isPresidentTeam && presidentFeaturesEnabled;

  if (loadError?.recruitmentId === recruitmentId) {
    return (
      <div role="alert" className="text-muted-foreground p-8 text-center">
        {loadError.message}
      </div>
    );
  }
  if (!round || round.recruitment_id !== recruitmentId) {
    return (
      <InlineLoadingState
        message="면접 관리를 불러오는 중입니다."
        className="flex flex-1 items-center justify-center p-8"
        textToneClassName="text-muted-foreground"
      />
    );
  }

  const back = canManageAsPresident
    ? { href: "/staff-recruitments", label: "모집 관리로 돌아가기" }
    : { href: `/staff-applications?recruitmentId=${recruitmentId}`, label: "운영진 지원서로 돌아가기" };

  return (
    <div className="space-y-10 p-4 sm:p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="면접 관리"
          description={`${formatStaffRecruitmentTitle(round.act_year, round.act_semester)} 회차의 ${canManageAsPresident ? "면접 질문과 면접자를 관리합니다." : "면접 기록을 적습니다."}`}
          leadingAction={
            <Button variant="ghost" size="icon" className="size-11" asChild>
              <Link href={back.href} aria-label={back.label} title={back.label}>
                <ArrowLeft className="size-5" />
              </Link>
            </Button>
          }
        />
        {canManageAsPresident && (
          <Button variant="outline" asChild>
            <Link href={`/staff-recruitments/${recruitmentId}/interview`}>
              <CalendarClock className="mr-1 size-4" />
              면접 일정
            </Link>
          </Button>
        )}
      </div>

      {canManageAsPresident && (
        <StaffInterviewQuestionsSection
          recruitmentId={recruitmentId}
          departments={round.departments
            .filter((department) => department.active)
            .map((department) => ({ department_id: department.department_id, name: department.name }))}
          onChanged={() => setQuestionsVersion((version) => version + 1)}
        />
      )}

      <StaffInterviewBoardSection
        recruitmentId={recruitmentId}
        isPresidentTeam={canManageAsPresident}
        questionsVersion={questionsVersion}
        requiredQuestionIds={new Set(round.questions.filter((question) => question.required).map((question) => question.question_id))}
        onAccessDenied={denyAccess}
        onPresidentAccessDenied={denyPresidentAccess}
      />
    </div>
  );
}
