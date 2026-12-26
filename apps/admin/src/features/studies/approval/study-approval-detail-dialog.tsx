"use client";
import type { ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toFileDownloadUrl } from "@core/utils/file-download";
import { InlineErrorState, InlineLoadingState } from "@ui/components/server";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/list/data-table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TableCell, TableRow } from "@/components/ui/table";
import type { AdminStudyDetail } from "../api";
import { getStudyTagLabel } from "../constants";
import type { Study } from "../types";
import { formatDate, formatDateTime, formatLocation, formatStudyTime, getSafeExternalUrl, splitPlanContent } from "./study-approval-formatters";

const DIFFICULTY_LABELS: Record<string, string> = {
  EASY: "쉬움",
  SEMI_EASY: "조금 쉬움",
  NORMAL: "보통",
  SEMI_HARD: "조금 어려움",
  HARD: "어려움",
};

interface StudyApprovalDetailDialogProps {
  study: Study | null;
  detail: AdminStudyDetail | null;
  isLoading: boolean;
  isSubmitting: boolean;
  showReviewActions: boolean;
  onClose: () => void;
  onApprove: (study: Study) => void;
  onReject: (study: Study) => void;
}

export function StudyApprovalDetailDialog({
  study,
  detail,
  isLoading,
  isSubmitting,
  showReviewActions,
  onClose,
  onApprove,
  onReject,
}: StudyApprovalDetailDialogProps) {
  const isOpen = Boolean(study);
  const studyName = detail?.study_name ?? study?.study_name ?? "";
  const tags = detail?.tags ?? study?.tags ?? [];
  const thumbnailUrl = detail?.thumbnail_image;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle>스터디 개설 요청 검토</DialogTitle>
          <DialogDescription>
            개설 신청 내용을 확인한 뒤 승인 또는 반려해주세요.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <InlineLoadingState
            message="신청 정보를 불러오는 중입니다."
            className="py-16"
            textToneClassName="text-muted-foreground"
          />
        ) : detail ? (
          <div className="flex flex-col gap-10">
            {thumbnailUrl && (
              <>
                {/* 백엔드 저장소 이미지는 Next 이미지 최적화의 remotePatterns 제약으로
                    표시되지 않았던 이력이 있어 원본 URL을 브라우저에서 직접 로드한다. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbnailUrl}
                  alt={`${studyName} 썸네일`}
                  className="max-h-72 w-full rounded-lg border object-contain"
                />
              </>
            )}

            <ReviewSection title="스터디 개요">
              <StudyOverviewTable detail={detail} study={study} studyName={studyName} tags={tags} />
            </ReviewSection>

            <ReviewSection title="스터디 소개">
              <p className="text-text-basic bg-surface-gray-subtler whitespace-pre-wrap rounded-xl p-4 text-[15px] leading-[1.5] md:p-6 md:text-[17px]">
                {detail.explanation || detail.goal || "-"}
              </p>
            </ReviewSection>

            <ReviewSection title="커리큘럼">
              {detail.plans && detail.plans.length > 0 ? (
                <CurriculumReviewTable plans={detail.plans} />
              ) : (
                <p className="text-muted-foreground text-sm">
                  등록된 커리큘럼이 없습니다.
                </p>
              )}
            </ReviewSection>

            <ReviewSection title="참고자료">
              {detail.references && detail.references.length > 0 ? (
                <ul className="space-y-2">
                  {detail.references.map((reference) => (
                    <li
                      key={reference.id}
                      className="bg-muted flex items-start gap-3 rounded-lg px-4 py-3 text-sm"
                    >
                      <span className="text-muted-foreground mr-2 font-medium">
                        {reference.reference_type === "FILE" ? "파일" : "링크"}
                      </span>
                      <ReferenceContent reference={reference} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-sm">
                  등록된 참고자료가 없습니다.
                </p>
              )}
            </ReviewSection>
          </div>
        ) : (
          <InlineErrorState
            message="신청 정보를 불러오지 못했습니다."
            className="py-16"
            textToneClassName="text-destructive"
          />
        )}

        {study?.study_status === "REJECTED" && (
          <RejectReasonPanel reason={study.reject_reason} />
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            닫기
          </Button>
          {study && detail && showReviewActions && (
            <>
              <Button
                type="button"
                variant="destructive"
                disabled={isSubmitting}
                onClick={() => onReject(study)}
              >
                반려
              </Button>
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={() => onApprove(study)}
              >
                승인
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CurriculumReviewTable({
  plans,
}: {
  plans: NonNullable<AdminStudyDetail["plans"]>;
}) {
  const rows = plans
    .slice()
    .sort((first, second) => first.week_num - second.week_num)
    .flatMap((plan) => {
      const contents = splitPlanContent(plan.content);
      return contents.map((content, contentIndex) => ({
        key: `${plan.id}-${contentIndex}`,
        plan,
        content,
        contentIndex,
        rowSpan: contents.length,
      }));
    });
  return (
    <div className="overflow-x-auto">
      <DataTable
        columns={curriculumColumns}
        data={rows}
        getRowId={(row) => row.key}
        showPagination={false}
        tableContainerClassName=""
        tableClassName="w-full min-w-[640px] table-fixed border-collapse [&_thead_th]:border-b [&_thead_th]:border-secondary-10 [&_thead_th]:bg-secondary-5 [&_thead_th]:px-2 [&_thead_th]:py-2"
        renderRow={({ key, plan, content, contentIndex, rowSpan }) => (
          <TableRow key={key}>
            {contentIndex === 0 && (
              <>
                <TableCell rowSpan={rowSpan} className={`${CURRICULUM_BODY_CELL_CLASS} text-center`}>
                  {plan.week_num}주차
                </TableCell>
                <TableCell rowSpan={rowSpan} className={`${CURRICULUM_BODY_CELL_CLASS} whitespace-nowrap`}>
                  {formatDate(plan.date)}
                </TableCell>
                <TableCell rowSpan={rowSpan} className={`${CURRICULUM_BODY_CELL_CLASS} break-words`}>
                  {plan.section || "-"}
                </TableCell>
              </>
            )}
            <TableCell className={`${CURRICULUM_BODY_CELL_CLASS} whitespace-pre-wrap break-words text-left`}>
              {content}
            </TableCell>
          </TableRow>
        )}
      />
    </div>
  );
}

function ReferenceContent({
  reference,
}: {
  reference: NonNullable<AdminStudyDetail["references"]>[number];
}) {
  const safeContentUrl = getSafeExternalUrl(reference.content);
  const href =
    reference.reference_type === "FILE" && safeContentUrl
      ? toFileDownloadUrl(safeContentUrl)
      : safeContentUrl;

  if (href) {
    return (
      <a
        href={href}
        download={reference.reference_type === "FILE" || undefined}
        target={reference.reference_type === "URL" ? "_blank" : undefined}
        rel={reference.reference_type === "URL" ? "noreferrer" : undefined}
        className="text-primary break-all underline underline-offset-2"
      >
        {reference.file_name ?? reference.content}
      </a>
    );
  }

  return <span className="break-all">{reference.content || "-"}</span>;
}

function ReviewSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-text-basic text-[19px] font-bold leading-[1.5]">
        {title}
      </h3>
      {children}
    </section>
  );
}

type OverviewRow = { label: string; value: ReactNode };
const overviewColumns: ColumnDef<OverviewRow>[] = [
  { id: "label", header: "항목" },
  { id: "value", header: "내용" },
];

function StudyOverviewTable({ detail, study, studyName, tags }: {
  detail: AdminStudyDetail;
  study: Study | null;
  studyName: string;
  tags: string[];
}) {
  const rows: OverviewRow[] = [
    { label: "멘토", value: [detail.primary_mentor_name ?? study?.primary_mentor_name, detail.secondary_mentor_name ?? study?.secondary_mentor_name].filter(Boolean).join(", ") || "-" },
    { label: "스터디명", value: studyName || "-" },
    { label: "한 줄 소개", value: detail.one_liner || "-" },
    { label: "태그", value: tags.length ? tags.map(getStudyTagLabel).join(", ") : <EmptyValue /> },
    { label: "난이도", value: detail.difficulty ? (DIFFICULTY_LABELS[detail.difficulty] ?? detail.difficulty) : "-" },
    { label: "강의시간", value: formatStudyTime(detail) },
    { label: "장소", value: formatLocation(detail) },
    { label: "면접 여부", value: detail.requires_interview ? `있음 (${formatDateTime(detail.interview_date)})` : "없음" },
  ];
  return (
    <DataTable
      columns={overviewColumns}
      data={rows}
      getRowId={(row) => row.label}
      showPagination={false}
      showHeader={false}
      tableContainerClassName=""
      tableClassName="[&_tbody]:divide-y [&_tbody]:divide-border"
      renderRow={({ label, value }) => (
        <TableRow key={label}>
          <TableCell className="w-[100px] whitespace-nowrap py-3 pr-3 md:w-[140px]">{label}</TableCell>
          <TableCell className="py-3">{value}</TableCell>
        </TableRow>
      )}
    />
  );
}

function EmptyValue() {
  return <span className="text-text-subtle">-</span>;
}

function RejectReasonPanel({ reason }: { reason: string | null }) {
  return (
    <section className="border-border-danger-light bg-surface-danger-subtler rounded-lg border p-4">
      <h3 className="text-text-danger text-sm font-semibold">반려 사유</h3>
      <p className="text-text-basic mt-2 whitespace-pre-wrap text-sm leading-6">
        {reason?.trim() || "등록된 반려 사유가 없습니다."}
      </p>
    </section>
  );
}

const curriculumColumns: ColumnDef<{
  key: string;
  plan: NonNullable<AdminStudyDetail["plans"]>[number];
  content: string;
  contentIndex: number;
  rowSpan: number;
}>[] = [
  { id: "week", header: "주차", size: 60 },
  { id: "date", header: "진행 날짜", size: 120 },
  { id: "section", header: "주제", size: 240 },
  { id: "content", header: "내용" },
];
const CURRICULUM_BODY_CELL_CLASS =
  "border-border-gray-light border-b bg-surface-white px-2 py-2 align-top";
