"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, X } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { TimeSlotGrid } from "@ui/components/client";
import type { StaffInterviewSchedule, StaffInterviewScheduleApplicant, StaffInterviewSlot } from "@core/types/staff-recruitment";
import { formatStaffRecruitmentTitle } from "@core/staff-recruitment";
import { availableApplicantsBySlot, hasNoOverlap, interviewSlotStarts, toInterviewSlotKeys, toInterviewSlotRequest } from "@core/staff-interview";
import { clockTimeToMinute, formatSlotDate, formatSlotRange, minuteToClockTime, parseTimeSlotKey, timeSlotKey } from "@core/time-slot";
import { handleApiError } from "@core/utils/api-client";
import { InlineLoadingState } from "@ui/components/server";
import { PageHeader } from "@/components/page-header";
import { DataTable } from "@/components/list/data-table";
import { DropdownMenu, DropdownMenuActionTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/list/dropdown-menu";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TableCell, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/Toast";
import { assignStaffInterview, confirmStaffInterviewSchedule, getStaffInterviewSchedule, getStaffRecruitments, saveStaffInterviewHostSlots, unassignStaffInterview } from "./api";

function formatDate(date: string): string {
  const { label, weekday } = formatSlotDate(date);
  return `${label}(${weekday})`;
}

function formatSlot(slot: StaffInterviewSlot, slotMinutes: number): string {
  return `${formatDate(slot.date)} ${formatSlotRange(slot.start_minute, slotMinutes)}`;
}

function departmentsOf(applicant: StaffInterviewScheduleApplicant) {
  const byPriority = (priority: number) =>
    applicant.applied_departments.find((department) => department.priority === priority)?.name ?? "-";
  return { first: byPriority(1), second: byPriority(2) };
}

const applicantColumns: ColumnDef<StaffInterviewScheduleApplicant>[] = [
  { id: "name", header: "이름", size: 134, enableSorting: false },
  { id: "firstDepartment", header: "1지망", size: 173, enableSorting: false },
  { id: "secondDepartment", header: "2지망", size: 173, enableSorting: false },
  { id: "interviewTime", header: "면접 일시", size: 422, enableSorting: false },
  {
    id: "actions",
    header: () => <span className="sr-only">작업</span>,
    size: 58,
    enableSorting: false,
  },
];

/**
 * 면접 일정 조율.
 *
 * 회장단이 면접을 볼 수 있는 시간을 칠하면, 칸마다 그 시간에 되는 지원자를 보여 준다.
 * 누구를 어느 칸에 넣을지는 회장단이 정한다. 면접은 한 타임에 한 명이다.
 * 시간이 맞지 않는 지원자는 표에서 아무 빈 칸에나 직접 넣는다.
 */
export function StaffInterviewScheduleView({ recruitmentId }: { recruitmentId: number }) {
  const router = useRouter();
  const [schedule, setSchedule] = useState<StaffInterviewSchedule | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hostDraft, setHostDraft] = useState<Set<string>>(new Set());
  const [editingApplicantId, setEditingApplicantId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = useCallback((next: StaffInterviewSchedule) => {
    setSchedule(next);
    setHostDraft(toInterviewSlotKeys(next.host_slots));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loaded, rounds] = await Promise.all([
          getStaffInterviewSchedule(recruitmentId),
          getStaffRecruitments(),
        ]);
        if (cancelled) return;
        apply(loaded);
        const round = rounds.find((item) => item.recruitment_id === recruitmentId);
        setTitle(round ? formatStaffRecruitmentTitle(round.act_year, round.act_semester) : null);
      } catch (error) {
        if (!cancelled) setLoadError(await handleApiError(error));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [recruitmentId, apply]);

  const run = async (action: () => Promise<StaffInterviewSchedule>, success?: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      apply(await action());
      if (success) toast.success(success);
      return true;
    } catch (error) {
      toast.inlineError(await handleApiError(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const requestUnassign = async (applicant: StaffInterviewScheduleApplicant) => {
    if (busy || !schedule || !applicant.assigned_slot) return;
    const confirmed = await confirmDialog({
      title: "면접 배정 취소",
      description: `${applicant.applicant_name}의 면접 배정을 취소하시겠습니까?`,
      confirmLabel: "배정 취소",
      cancelLabel: "닫기",
    });
    if (!confirmed) return;
    await run(() => unassignStaffInterview(recruitmentId, applicant.application_id));
  };

  const requestAssignment = async (applicant: StaffInterviewScheduleApplicant, slot: StaffInterviewSlot) => {
    if (busy || !schedule) return false;
    const previous = applicant.assigned_slot;
    if (previous?.date === slot.date && previous.start_minute === slot.start_minute) return true;
    return run(
      () => assignStaffInterview(recruitmentId, applicant.application_id, slot),
      `${applicant.applicant_name}의 면접 시간을 ${previous ? "수정" : "지정"}했습니다.`,
    );
  };

  const savedHostKeys = useMemo(
    () => (schedule ? toInterviewSlotKeys(schedule.host_slots) : new Set<string>()),
    [schedule],
  );
  const hostDirty =
    hostDraft.size !== savedHostKeys.size ||
    Array.from(hostDraft).some((key) => !savedHostKeys.has(key));

  if (loadError) {
    return <div className="text-muted-foreground p-8 text-center">{loadError}</div>;
  }
  if (!schedule) {
    return (
      <InlineLoadingState
        message="면접 일정을 불러오는 중입니다."
        className="p-8"
        textToneClassName="text-muted-foreground"
      />
    );
  }

  const { plan, applicants } = schedule;
  const editingApplicant = applicants.find((applicant) => applicant.application_id === editingApplicantId);
  const bySlot = availableApplicantsBySlot(schedule.host_slots, applicants);
  const assignedByKey = new Map(
    applicants
      .filter((applicant) => applicant.assigned_slot)
      .map((applicant) => [
        timeSlotKey(applicant.assigned_slot!.date, applicant.assigned_slot!.start_minute),
        applicant,
      ]),
  );
  return (
    <div className="space-y-10 p-4 sm:p-6 md:p-8">
      <PageHeader
        title="면접 일정"
        description={
          title
            ? `${title} 회차의 면접 시간을 회장단과 지원자의 가능 시간을 맞춰 정합니다.`
            : "회장단과 지원자의 가능 시간을 맞춰 면접 시간을 정합니다."
        }
        leadingAction={
          <Button variant="ghost" size="icon" className="size-11" asChild>
            <Link href="/staff-recruitments" aria-label="모집 관리로 돌아가기">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
        }
      />

      <section className="space-y-3" aria-labelledby="host-slots-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="host-slots-heading" className="text-lg font-bold">
              면접 가능 시간
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              회장단이 면접을 볼 수 있는 시간을 칠해 주세요. 시간 단위는{" "}
              {plan.slot_minutes === 60 ? "1시간" : `${plan.slot_minutes}분`}입니다.
            </p>
          </div>
          <Button
            disabled={!hostDirty || busy}
            onClick={() =>
              run(
                () => saveStaffInterviewHostSlots(recruitmentId, toInterviewSlotRequest(hostDraft)),
                "회장단 가능 시간을 저장했습니다.",
              )
            }
          >
            저장
          </Button>
        </div>
        <TimeSlotGrid
          dates={plan.dates}
          startHour={plan.start_hour}
          endHour={plan.end_hour}
          slotMinutes={plan.slot_minutes}
          value={hostDraft}
          onChange={setHostDraft}
          disabled={busy}
          description={null}
          ariaLabel="면접 가능 시간 선택표"
        />
      </section>

      <section className="space-y-3" aria-labelledby="by-slot-heading">
        <div>
          <h2 id="by-slot-heading" className="text-lg font-bold">
            시간대별 가능 지원자
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            회장단과 지원자가 모두 되는 시간입니다. 지원자 이름을 누르면 그 시간에 배정됩니다.
          </p>
        </div>

        {bySlot.size === 0 ? (
          <p className="text-muted-foreground rounded-lg border p-6 text-center text-sm">
            저장된 회장단 가능 시간이 없습니다. 위에서 시간을 칠하고 저장해 주세요.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {Array.from(bySlot.entries()).map(([key, candidates]) => {
              const slot = parseTimeSlotKey(key);
              const assigned = assignedByKey.get(key);
              return (
                <li key={key} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start">
                  <span className="w-56 shrink-0 text-sm font-medium tabular-nums sm:pt-1.5">
                    {formatDate(slot.date)} {formatSlotRange(slot.startMinute, plan.slot_minutes)}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {assigned ? (
                      <Badge className="gap-1 bg-primary-50 py-0 pl-2.5 pr-0 text-white hover:bg-primary-50">
                        <span>{assigned.applicant_name} 배정</span>
                        <Button
                          variant="ghost"
                          size="actionIcon"
                          type="button"
                          className="rounded-l-none text-white hover:bg-white/20 hover:text-white focus-visible:ring-white"
                          aria-label={`${assigned.applicant_name} 배정 취소`}
                          disabled={busy}
                          onClick={() => void requestUnassign(assigned)}
                        >
                          <X aria-hidden="true" />
                        </Button>
                      </Badge>
                    ) : candidates.length === 0 ? (
                      <span className="text-muted-foreground text-sm">-</span>
                    ) : (
                      candidates.map((candidate) => {
                        const elsewhere = candidate.assigned_slot !== null;
                        return (
                          <Button
                            key={candidate.application_id}
                            variant="outline"
                            size="sm"
                            disabled={busy || elsewhere}
                            onClick={() =>
                              run(() =>
                                assignStaffInterview(recruitmentId, candidate.application_id, {
                                  date: slot.date,
                                  start_minute: slot.startMinute,
                                }),
                              )
                            }
                          >
                            {candidate.applicant_name}
                            <span className="text-muted-foreground ml-1 text-xs">
                              {departmentsOf(candidate).first}
                            </span>
                          </Button>
                        );
                      })
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="applicants-heading">
        <div>
          <h2 id="applicants-heading" className="text-lg font-bold">
            지원자별 면접 일시
          </h2>
        </div>
        <DataTable
          columns={applicantColumns}
          data={applicants}
          getRowId={(applicant) => String(applicant.application_id)}
          showPagination={false}
          tableClassName="min-w-[960px] table-fixed"
          emptyMessage="이 회차에 제출된 지원서가 없습니다."
          renderRow={(applicant) => (
            <ApplicantRow
              key={applicant.application_id}
              applicant={applicant}
              schedule={schedule}
              busy={busy}
              onEdit={() => setEditingApplicantId(applicant.application_id)}
              onUnassign={() => void requestUnassign(applicant)}
            />
          )}
        />
        {editingApplicant && (
          <StaffInterviewAssignmentDialog
            key={editingApplicant.application_id}
            applicant={editingApplicant}
            schedule={schedule}
            busy={busy}
            onClose={() => setEditingApplicantId(null)}
            onSave={(slot) => requestAssignment(editingApplicant, slot)}
          />
        )}
      </section>

      <footer className="flex justify-end pt-6">
        <div className="flex gap-2">
          <Button
            disabled={busy || hostDirty}
            onClick={() =>
              void run(() => confirmStaffInterviewSchedule(recruitmentId), "면접 일정을 확정했습니다.")
            }
          >
            일정 확정
          </Button>
          <Button
            variant="outline"
            disabled={!schedule.confirmed_at || busy}
            onClick={() => router.push(`/staff-recruitments/${recruitmentId}/interviews`)}
          >
            면접 관리
          </Button>
        </div>
      </footer>
    </div>
  );
}

function ApplicantRow({
  applicant,
  schedule,
  busy,
  onEdit,
  onUnassign,
}: {
  applicant: StaffInterviewScheduleApplicant;
  schedule: StaffInterviewSchedule;
  busy: boolean;
  onEdit: () => void;
  onUnassign: () => void;
}) {
  const { plan } = schedule;
  const { first, second } = departmentsOf(applicant);
  const noOverlap = hasNoOverlap(schedule.host_slots, applicant);

  return (
    <TableRow>
      <TableCell className="font-medium">{applicant.applicant_name}</TableCell>
      <TableCell>{first}</TableCell>
      <TableCell>{second}</TableCell>
      <TableCell>
        {applicant.assigned_slot ? (
          <span className="tabular-nums">{formatSlot(applicant.assigned_slot, plan.slot_minutes)}</span>
        ) : (
          <span className="text-muted-foreground inline-flex flex-wrap items-center gap-2">
            -
            {noOverlap && <Badge variant="outline">겹치는 시간 없음</Badge>}
          </span>
        )}
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuActionTrigger
            label={`${applicant.applicant_name} 면접 배정 관리`}
            disabled={busy}
          />
          <DropdownMenuContent>
            <DropdownMenuItem
              variant="destructive"
              disabled={!applicant.assigned_slot || busy}
              onSelect={onUnassign}
            >
              배정 취소
            </DropdownMenuItem>
            <DropdownMenuItem disabled={busy} onSelect={onEdit}>
              배정 수정
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

function StaffInterviewAssignmentDialog({
  applicant,
  schedule,
  busy,
  onClose,
  onSave,
}: {
  applicant: StaffInterviewScheduleApplicant;
  schedule: StaffInterviewSchedule;
  busy: boolean;
  onClose: () => void;
  onSave: (slot: StaffInterviewSlot) => Promise<boolean>;
}) {
  const { plan } = schedule;
  const [date, setDate] = useState(applicant.assigned_slot?.date ?? plan.dates[0] ?? "");
  const [minute, setMinute] = useState(applicant.assigned_slot ? String(applicant.assigned_slot.start_minute) : "");
  const [typed, setTyped] = useState(applicant.assigned_slot ? minuteToClockTime(applicant.assigned_slot.start_minute) : "");

  // 다른 지원자가 들어간 시간은 고를 수 없다. 면접은 한 타임에 한 명이다.
  const takenByOthers = new Set(
    schedule.applicants
      .filter((other) => other.application_id !== applicant.application_id && other.assigned_slot)
      .map((other) => timeSlotKey(other.assigned_slot!.date, other.assigned_slot!.start_minute)),
  );
  const allStarts = interviewSlotStarts(plan);
  const freeMinutes = allStarts.filter((start) => !takenByOthers.has(timeSlotKey(date, start)));
  const typedMinute = clockTimeToMinute(typed);
  const typedError =
    typedMinute === null
      ? null
      : !allStarts.includes(typedMinute)
        ? `${plan.start_hour}시~${plan.end_hour}시 사이, ${plan.slot_minutes}분 단위로 입력해 주세요.`
        : takenByOthers.has(timeSlotKey(date, typedMinute))
          ? "다른 지원자가 배정된 시간입니다."
          : null;
  const unchanged = applicant.assigned_slot?.date === date && applicant.assigned_slot.start_minute === Number(minute);
  const dateId = `interview-date-${applicant.application_id}`;
  const timeId = `interview-time-${applicant.application_id}`;
  const directTimeId = `interview-direct-time-${applicant.application_id}`;
  const errorId = `interview-time-error-${applicant.application_id}`;

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>배정 수정</DialogTitle>
          <DialogDescription>{applicant.applicant_name}의 면접 일시를 선택해 주세요.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (busy || !date || !minute || unchanged) return;
            void onSave({ date, start_minute: Number(minute) }).then((saved) => {
              if (saved) onClose();
            });
          }}
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={dateId}>날짜</Label>
              <Select
                value={date}
                onValueChange={(next) => {
                  setDate(next);
                  setMinute("");
                  setTyped("");
                }}
                disabled={busy}
              >
                <SelectTrigger id={dateId}>
                  <SelectValue placeholder="날짜 선택" />
                </SelectTrigger>
                <SelectContent>
                  {plan.dates.map((candidate) => (
                    <SelectItem key={candidate} value={candidate}>
                      {formatDate(candidate)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={timeId}>시간</Label>
              <Select
                value={minute}
                onValueChange={(next) => {
                  setMinute(next);
                  setTyped(minuteToClockTime(Number(next)));
                }}
                disabled={busy}
              >
                <SelectTrigger id={timeId}>
                  <SelectValue placeholder="시간 선택" />
                </SelectTrigger>
                <SelectContent>
                  {freeMinutes.map((start) => (
                    <SelectItem key={start} value={String(start)}>
                      {formatSlotRange(start, plan.slot_minutes)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={directTimeId}>시작 시각 직접 입력</Label>
              <Input
                id={directTimeId}
                type="time"
                step={plan.slot_minutes * 60}
                value={typed}
                disabled={busy}
                onChange={(event) => {
                  const value = event.target.value;
                  setTyped(value);
                  const typedMinute = clockTimeToMinute(value);
                  setMinute(typedMinute !== null && freeMinutes.includes(typedMinute) ? String(typedMinute) : "");
                }}
                aria-invalid={typedError !== null}
                aria-describedby={typedError ? errorId : undefined}
              />
              {typedError && (
                <p id={errorId} className="text-destructive text-xs">
                  {typedError}
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={busy || !date || !minute || unchanged}>
              저장
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
