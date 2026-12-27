"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { HTTPError } from "ky";
import { ClipboardList, ShieldAlert } from "lucide-react";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import type { AdminStaffRecruitmentRound, StaffApplicationDetail, StaffApplicationSummary } from "@core/types/staff-recruitment";
import { formatStaffInterviewAvailability, formatStaffRecruitmentDepartment, formatStaffRecruitmentTitle } from "@core/staff-recruitment";
import { handleApiError } from "@core/utils/api-client";
import { LoadingState } from "@ui/components/server";
import { PageHeader } from "@/components/page-header";
import { DataTable } from "@/components/list/data-table";
import { SearchBar } from "@/components/list/search-bar";
import { OffsetPagination } from "@/components/list/offset-pagination";
import { SortableHeader } from "@/components/list/sortable-header";
import { DropdownMenuItem } from "@/components/list/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/Toast";
import { StaffApplicationAnswerList } from "./StaffApplicationAnswerList";
import { StaffApplicationDecision } from "./StaffApplicationDecision";
import { StaffApplicantInfoTable } from "./StaffApplicantInfoTable";
import { getPublicStaffInterviewPlan, getStaffApplicationDetail, getStaffApplications, getReviewableStaffRecruitments, type StaffApplicationPage, type StaffApplicationSort } from "./api";

const EMPTY_PAGE: StaffApplicationPage = {
  content: [],
  totalElements: 0,
  currentPage: 0,
  totalPages: 0,
  pageSize: 20,
};

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function departmentName(item: StaffApplicationSummary, priority: 1 | 2) {
  const name = item.applied_departments.find(
    (choice) => choice.priority === priority,
  )?.name;
  return name ? formatStaffRecruitmentDepartment(name) : "-";
}

function isAccessDenied(error: unknown) {
  return error instanceof HTTPError && error.response.status === 403;
}

export function StaffApplicationsView({
  initialRecruitmentId,
  isPresidentTeam,
}: {
  initialRecruitmentId?: number;
  isPresidentTeam: boolean;
}) {
  const [rounds, setRounds] = useState<AdminStaffRecruitmentRound[]>([]);
  const [recruitmentId, setRecruitmentId] = useState<number | null>(null);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<StaffApplicationSort | undefined>(undefined);
  const [data, setData] = useState<StaffApplicationPage>(EMPTY_PAGE);
  const [loading, setLoading] = useState(true);
  const [roundsLoading, setRoundsLoading] = useState(true);
  const [hasLoadedApplications, setHasLoadedApplications] = useState(false);
  const [detail, setDetail] = useState<StaffApplicationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [interviewSlotMinutes, setInterviewSlotMinutes] = useState<number | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);

  const selectedRound = useMemo(
    () =>
      rounds.find((round) => round.recruitment_id === recruitmentId) ?? null,
    [recruitmentId, rounds],
  );
  const requiredQuestionIds = useMemo(
    () =>
      new Set(
        rounds
          .find((round) => round.recruitment_id === detail?.recruitment_id)
          ?.questions.filter((question) => question.required)
          .map((question) => question.question_id) ?? [],
      ),
    [detail?.recruitment_id, rounds],
  );
  const interviewAvailability = detail
    ? formatStaffInterviewAvailability(detail.interview_slots, interviewSlotMinutes)
    : [];

  useEffect(() => {
    if (initialRecruitmentId) setRecruitmentId(initialRecruitmentId);
    getReviewableStaffRecruitments()
      .then((items) => {
        setRounds(items);
        if (!initialRecruitmentId) {
          setRecruitmentId(items[0]?.recruitment_id ?? null);
        }
      })
      .catch(async (error) => {
        if (isAccessDenied(error)) {
          setAccessDenied(true);
        } else if (!initialRecruitmentId) {
          toast.inlineError(await handleApiError(error));
        }
      })
      .finally(() => {
        setRoundsLoading(false);
        setLoading(false);
      });
  }, [initialRecruitmentId]);

  const load = useCallback(async () => {
    if (!recruitmentId) return;
    setLoading(true);
    try {
      setData(
        await getStaffApplications({
          recruitmentId,
          departmentId: departmentId ?? undefined,
          search: search || undefined,
          page,
          sort,
        }),
      );
      setAccessDenied(false);
    } catch (error) {
      setData(EMPTY_PAGE);
      setDetail(null);
      if (isAccessDenied(error)) {
        setAccessDenied(true);
      } else {
        toast.inlineError(await handleApiError(error));
      }
    } finally {
      setHasLoadedApplications(true);
      setLoading(false);
    }
  }, [departmentId, page, recruitmentId, search, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (applicationId: number) => {
    if (!recruitmentId || detailLoading) return;
    setDetailLoading(true);
    try {
      const application = await getStaffApplicationDetail(recruitmentId, applicationId);
      let slotMinutes: number | null = null;
      if (application.interview_slots.length > 0) {
        try {
          slotMinutes = (await getPublicStaffInterviewPlan(recruitmentId))?.slot_minutes ?? null;
        } catch {
          // 계획 조회에 실패해도 제출된 가능 시각은 보여 준다.
        }
      }
      setInterviewSlotMinutes(slotMinutes);
      setDetail(application);
    } catch (error) {
      setDetail(null);
      setInterviewSlotMinutes(null);
      if (isAccessDenied(error)) {
        setData(EMPTY_PAGE);
        setAccessDenied(true);
      } else {
        toast.inlineError(await handleApiError(error));
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const sorting: SortingState = sort
    ? [{ id: sort.startsWith("department:") ? "department" : "submittedAt", desc: sort.endsWith(":DESC") }]
    : [];
  const columns: ColumnDef<StaffApplicationSummary>[] = [
    {
      accessorKey: "applicant_name",
      header: "이름",
      cell: ({ row }) => <span className="font-medium">{row.original.applicant_name}</span>,
      enableSorting: false,
    },
    {
      id: "department",
      header: ({ column }) => <SortableHeader column={column}>학과</SortableHeader>,
      cell: ({ row }) => row.original.applicant_department ?? "-",
    },
    {
      id: "firstDepartment",
      header: "1지망 부서",
      cell: ({ row }) => departmentName(row.original, 1),
      enableSorting: false,
    },
    {
      id: "secondDepartment",
      header: "2지망 부서",
      cell: ({ row }) => departmentName(row.original, 2),
      enableSorting: false,
    },
    {
      id: "submittedAt",
      header: ({ column }) => <SortableHeader column={column}>제출 시각</SortableHeader>,
      cell: ({ row }) => dateLabel(row.original.submitted_at),
    },
  ];

  if (accessDenied) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
        <ShieldAlert className="text-muted-foreground h-12 w-12" />
        <h1 className="text-xl font-bold">지원서 열람 권한이 없습니다</h1>
        <p className="text-muted-foreground max-w-md text-sm">
          회장단 또는 이 모집 회차의 유효한 열람자만 지원서를 확인할 수 있습니다.
        </p>
        <Button variant="outline" onClick={() => void load()}>
          권한 다시 확인
        </Button>
      </div>
    );
  }
  if (roundsLoading || (recruitmentId !== null && !hasLoadedApplications)) {
    return <LoadingState />;
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="운영진 지원서"
          description="회차와 지망 부서를 기준으로 제출된 지원서를 확인합니다."
        />
        {/* 면접 기록은 모집이 마감된 회차에서만 적는다. */}
        {selectedRound?.publication_status === "CLOSED" && (
          <Button asChild>
            <Link href={`/staff-recruitments/${selectedRound.recruitment_id}/interviews`}>
              <ClipboardList className="mr-1 size-4" />
              면접 관리
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)_minmax(220px,1fr)]">
        <Select
          value={recruitmentId ? String(recruitmentId) : undefined}
          onValueChange={(value) => {
            setRecruitmentId(Number(value));
            setDepartmentId(null);
            setPage(0);
          }}
        >
          <SelectTrigger aria-label="모집 회차">
            <SelectValue placeholder="모집 회차 선택" />
          </SelectTrigger>
          <SelectContent>
            {recruitmentId && !selectedRound && (
              <SelectItem value={String(recruitmentId)}>
                회차 #{recruitmentId}
              </SelectItem>
            )}
            {rounds.map((round) => (
              <SelectItem
                key={round.recruitment_id}
                value={String(round.recruitment_id)}
              >
                {formatStaffRecruitmentTitle(
                  round.act_year,
                  round.act_semester,
                )}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={departmentId ? String(departmentId) : "all"}
          onValueChange={(value) => {
            setDepartmentId(value === "all" ? null : Number(value));
            setPage(0);
          }}
          disabled={!selectedRound}
        >
          <SelectTrigger aria-label="지원 부서">
            <SelectValue placeholder="지원 부서" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 부서</SelectItem>
            {selectedRound?.departments.map((department) => (
              <SelectItem
                key={department.department_id}
                value={String(department.department_id)}
              >
                {formatStaffRecruitmentDepartment(department.name)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SearchBar
          value={searchInput}
          onChange={setSearchInput}
          onSearch={() => {
            setSearch(searchInput.trim());
            setPage(0);
          }}
          placeholder="제출 당시 이름으로 검색해 보세요"
          ariaLabel="지원자 이름 검색"
        />
      </div>

      <DataTable
        columns={columns}
        data={loading ? [] : data.content}
        getRowId={(item) => String(item.application_id)}
        showPagination={false}
        sorting={sorting}
        onSortingChange={(updater) => {
          const next = typeof updater === "function" ? updater(sorting) : updater;
          const selected = next[0];
          setSort(
            selected && (selected.id === "department" || selected.id === "submittedAt")
              ? `${selected.id}:${selected.desc ? "DESC" : "ASC"}`
              : undefined,
          );
          setPage(0);
        }}
        emptyMessage={
          loading ? null : search || departmentId ? undefined : "등록된 지원서가 없습니다."
        }
        renderRowActions={(item) => (
          <DropdownMenuItem
            disabled={detailLoading}
            onSelect={() => void openDetail(item.application_id)}
          >
            지원서 보기
          </DropdownMenuItem>
        )}
        getRowActionLabel={(item) => `${item.applicant_name} 작업 메뉴`}
        isRowActionDisabled={() => detailLoading}
      />

      <OffsetPagination
        currentPage={data.currentPage}
        totalPages={data.totalPages}
        totalElements={data.totalElements}
        pageSize={data.pageSize}
        onPageChange={setPage}
      />

      <Dialog
        open={detail !== null}
        onOpenChange={(open) => !open && setDetail(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto p-6 sm:p-8">
          {detail && (
            <>
              <DialogHeader className="sr-only">
                <DialogTitle>{detail.applicant_name} 지원서</DialogTitle>
                <DialogDescription>지원자 정보와 문항별 답변</DialogDescription>
              </DialogHeader>
              <div className="space-y-8">
                <section
                  className="space-y-4"
                  aria-labelledby="applicant-info-heading"
                >
                  <h3
                    id="applicant-info-heading"
                    className="text-lg font-semibold"
                  >
                    지원자 정보
                  </h3>
                  <StaffApplicantInfoTable detail={detail} />
                </section>
                <section
                  className="space-y-4"
                  aria-labelledby="application-answers-heading"
                >
                  <h3
                    id="application-answers-heading"
                    className="text-lg font-semibold"
                  >
                    지원서
                  </h3>
                  <StaffApplicationAnswerList
                    detail={detail}
                    requiredQuestionIds={requiredQuestionIds}
                  />
                </section>
                {interviewAvailability.length > 0 && (
                  <section className="space-y-4" aria-labelledby="interview-availability-heading">
                    <h3 id="interview-availability-heading" className="text-lg font-semibold">
                      면접 가능 시각
                    </h3>
                    <ul className="space-y-5 rounded-lg border p-4">
                      {interviewAvailability.map(({ date, dateLabel, timeLabel }) => (
                        <li key={date}>
                          <h4 className="font-semibold">{dateLabel}</h4>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{timeLabel}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
              <DialogFooter className="gap-3 sm:items-center">
                <StaffApplicationDecision
                  recruitmentId={detail.recruitment_id}
                  applicationId={detail.application_id}
                  canDecide={isPresidentTeam && selectedRound?.publication_status === "CLOSED"}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDetail(null)}
                >
                  닫기
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
