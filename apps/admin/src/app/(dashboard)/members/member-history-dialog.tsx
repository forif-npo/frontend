"use client";
import { InlineErrorState, InlineLoadingState } from "@ui/components/server";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/list/data-table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { MemberHistory } from "./api";
import type { Member } from "./types";

const operatorColumns: ColumnDef<MemberHistory["operators"][number]>[] = [
  { id: "semester", header: "학기", cell: ({ row }) => formatSemester(row.original) },
  { id: "team", header: "소속 팀", cell: ({ row }) => row.original.team || "-" },
  { id: "title", header: "직책", cell: ({ row }) => row.original.title || "-" },
];

const mentorColumns: ColumnDef<MemberHistory["mentors"][number]>[] = [
  { id: "semester", header: "학기", cell: ({ row }) => formatSemester(row.original) },
  { id: "study", header: "스터디", cell: ({ row }) => row.original.studyName || "-" },
];

interface MemberHistoryDialogProps {
  member: Member | null;
  history: MemberHistory | null;
  isLoading: boolean;
  errorMessage: string | null;
  onClose: () => void;
}

export function MemberHistoryDialog({
  member,
  history,
  isLoading,
  errorMessage,
  onClose,
}: MemberHistoryDialogProps) {
  return (
    <Dialog
      open={member !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>부원 이력 상세</DialogTitle>
          <DialogDescription>
            {member
              ? `${member.userName}(${member.userId}) 님의 멘토 및 운영진 이력을 확인합니다.`
              : "멘토 및 운영진 이력을 확인합니다."}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <InlineLoadingState
            message="이력을 불러오는 중입니다."
            className="py-12"
            textToneClassName="text-muted-foreground"
          />
        ) : errorMessage ? (
          <InlineErrorState
            message={errorMessage}
            className="py-12"
            textToneClassName="text-destructive"
          />
        ) : history ? (
          <div className="space-y-7">
            {member?.isAdmin && (
              <HistorySection title="운영진 이력">
                {history.operators.length > 0 ? (
                  <DataTable
                    columns={operatorColumns}
                    data={history.operators}
                    getRowId={(operator) => `${operator.actYear}-${operator.actSemester}-${operator.team}-${operator.title}`}
                    showPagination={false}
                  />
                ) : (
                  <EmptyHistory />
                )}
              </HistorySection>
            )}

            {member?.isMentor && (
              <HistorySection title="멘토 이력">
                {history.mentors.length > 0 ? (
                  <DataTable
                    columns={mentorColumns}
                    data={history.mentors}
                    getRowId={(mentor) => `${mentor.actYear}-${mentor.actSemester}-${mentor.studyName}`}
                    showPagination={false}
                  />
                ) : (
                  <EmptyHistory />
                )}
              </HistorySection>
            )}
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            닫기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HistorySection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function EmptyHistory() {
  return (
    <p className="text-muted-foreground py-3 text-sm">
      표시할 이력이 없습니다.
    </p>
  );
}

function formatSemester({
  actYear,
  actSemester,
}: {
  actYear: number;
  actSemester: number;
}) {
  return actYear && actSemester ? `${actYear}-${actSemester}` : "-";
}
