"use client";
import { useEffect, useState } from "react";
import type { StaffInterviewerRecord, StaffInterviewSheet } from "@core/types/staff-recruitment";
import { formatStaffRecruitmentDepartment } from "@core/staff-recruitment";
import { handleApiError } from "@core/utils/api-client";
import { getStaffInterviewerRecords } from "./api";

interface ComparisonQuestion {
  key: string;
  content: string;
  answerOf: (record: StaffInterviewerRecord) => string | undefined;
}

interface ComparisonGroup {
  title: string;
  questions: ComparisonQuestion[];
}

function responseStatus(error: unknown): number | undefined {
  return typeof error === "object" && error !== null && "response" in error
    ? (error as { response?: { status?: number } }).response?.status
    : undefined;
}

/** 질문을 기록지와 같은 순서로 묶는다. 질문이 없는 묶음은 뺀다. */
export function comparisonGroups(sheet: StaffInterviewSheet): ComparisonGroup[] {
  const shared = (questions: StaffInterviewSheet["common_questions"]): ComparisonQuestion[] =>
    questions.map((question) => ({
      key: `question-${question.question_id}`,
      content: question.content,
      answerOf: (record) =>
        record.answers.find((item) => item.question_id === question.question_id)?.answer,
    }));
  const department = (priority: 1 | 2, value: StaffInterviewSheet["first_department"]): ComparisonGroup[] =>
    value
      ? [{
          title: `${priority}지망 · ${formatStaffRecruitmentDepartment(value.department_name)} 질문`,
          questions: shared(value.questions),
        }]
      : [];

  return [
    { title: "공통 질문", questions: shared(sheet.common_questions) },
    ...department(1, sheet.first_department),
    ...department(2, sheet.second_department),
    {
      title: "기타 질문",
      questions: sheet.extra_questions.map((extra) => ({
        key: `extra-${extra.extra_question_id}`,
        content: extra.content,
        answerOf: (record: StaffInterviewerRecord) =>
          record.extra_answers.find((item) => item.extra_question_id === extra.extra_question_id)?.answer,
      })),
    },
  ].filter((group) => group.questions.length > 0);
}

/** 회장단 전용. 질문마다 면접관별 답변을 나란히 보여 준다. */
export function StaffInterviewComparison({
  recruitmentId,
  sheet,
  onAccessDenied,
  onPresidentAccessDenied,
}: {
  recruitmentId: number;
  /** 답변을 저장하면 새 기록지로 바뀐다. 그때 비교도 다시 읽는다. */
  sheet: StaffInterviewSheet;
  onAccessDenied?: () => void;
  onPresidentAccessDenied?: () => void;
}) {
  const [records, setRecords] = useState<StaffInterviewerRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let queued = false;
    let accessEpoch = 0;
    let accessDenied = false;

    setRecords(null);
    setError(null);

    const load = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      if (inFlight) {
        queued = true;
        return;
      }
      inFlight = true;
      const requestEpoch = accessEpoch;
      try {
        const next = await getStaffInterviewerRecords(recruitmentId, sheet.application_id);
        if (cancelled || requestEpoch !== accessEpoch || document.visibilityState !== "visible") return;
        setRecords(next);
        setError(null);
      } catch (cause) {
        if (cancelled || requestEpoch !== accessEpoch || document.visibilityState !== "visible") return;
        const status = responseStatus(cause);
        if (status === 403) {
          accessDenied = true;
          setRecords(null);
          setError("회장단 답변 비교 권한이 만료되었거나 회수되었습니다.");
          onPresidentAccessDenied?.();
        } else if (status === 401) {
          accessDenied = true;
          setRecords(null);
          setError("면접 기록 열람 권한이 만료되었거나 회수되었습니다.");
          onAccessDenied?.();
        } else {
          setError(await handleApiError(cause));
        }
      } finally {
        inFlight = false;
        if (queued && !cancelled && !accessDenied && document.visibilityState === "visible") {
          queued = false;
          void load();
        }
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        accessEpoch += 1;
        queued = false;
        setRecords(null);
        setError(null);
        return;
      }
      void load();
    };

    void load();
    const intervalId = window.setInterval(() => void load(), 15_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onVisibilityChange);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onVisibilityChange);
    };
  }, [onAccessDenied, onPresidentAccessDenied, recruitmentId, sheet]);

  if (error) {
    return <p role="alert" className="text-destructive text-sm">{error}</p>;
  }
  if (!records) {
    return <p className="text-muted-foreground text-sm">면접관별 답변을 불러오는 중입니다.</p>;
  }
  if (records.length === 0) {
    return <p className="text-muted-foreground text-sm">아직 적힌 답변이 없습니다.</p>;
  }

  return (
    <div className="space-y-10">
      {comparisonGroups(sheet).map((group) => (
        <section key={group.title} className="space-y-4" aria-label={`${group.title} 비교`}>
          <h3 className="text-lg font-semibold">{group.title}</h3>
          <ol className="space-y-6">
            {group.questions.map((question, index) => (
              <li key={question.key} className="space-y-2">
                <h4 className="whitespace-pre-wrap break-words font-semibold">
                  {index + 1}. {question.content}
                </h4>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {records.map((record) => {
                    const answer = question.answerOf(record);
                    return (
                      <div key={record.interviewer_id} className="min-w-0 rounded-lg border p-3 text-sm">
                        <dt className="font-medium">{record.interviewer_name ?? "이름 없음"}</dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words leading-6">
                          {answer ?? <span className="text-muted-foreground">작성하지 않음</span>}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
