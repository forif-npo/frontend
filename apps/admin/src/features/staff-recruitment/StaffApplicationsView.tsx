"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { HTTPError } from "ky";
import { ClipboardList, MoreVertical, ShieldAlert } from "lucide-react";
import type { AdminStaffRecruitmentRound, StaffApplicationDetail, StaffApplicationSummary } from "@core/types/staff-recruitment";
import { formatStaffInterviewAvailability, formatStaffRecruitmentDepartment, formatStaffRecruitmentTitle } from "@core/staff-recruitment";
import { handleApiError } from "@core/utils/api-client";
import { PageHeader } from "@/components/page-header";
import { OffsetPagination } from "@/components/list/offset-pagination";
import { SortableHeader } from "@/components/list/sortable-header";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/list/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
      .finally(() => setLoading(false));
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
      setLoading(false);
    }
  }, [departmentId, page, recruitmentId, search, sort]);

  // SortableHeader가 쓰는 tanstack 열 메서드를 서버 정렬 값에 연결한다.
  const sortColumn = (field: "department" | "submittedAt") => ({
    getIsSorted: () => (sort?.startsWith(`${field}:`) ? (sort.endsWith("DESC") ? "desc" : "asc") : false) as false | "asc" | "desc",
    toggleSorting: (desc?: boolean) => {
      setSort(`${field}:${desc ? "DESC" : "ASC"}`);
      setPage(0);
    },
    clearSorting: () => {
      setSort(undefined);
      setPage(0);
    },
  });
  const ariaSort = (field: "department" | "submittedAt") => {
    const state = sortColumn(field).getIsSorted();
    return state === "asc" ? "ascending" : state === "desc" ? "descending" : "none";
  };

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

  return (
    <div className="space-y-6 p-4 sm:p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="운영진 지원서"
          description="회차와 지망 부서를 기준으로 제출된 지원서를 확인합니다."
        />
        {/* 면접 기록은 모집이 마감된 회차에서만 적는다. */}
        {selectedRound?.publication_status === "CLOSED" && (
          <Button variant="outline" asChild>
            <Link href={`/staff-recruitments/${selectedRound.recruitment_id}/interviews`}>
              <ClipboardList className="mr-1 size-4" />
              면접 관리
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)_minmax(220px,2fr)_auto]">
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
        <Input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              setSearch(searchInput.trim());
              setPage(0);
            }
          }}
          placeholder="제출 당시 이름 검색"
          aria-label="지원자 이름 검색"
        />
        <Button
          onClick={() => {
            setSearch(searchInput.trim());
            setPage(0);
          }}
        >
          검색
        </Button>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>이름</TableHead>
              <TableHead aria-sort={ariaSort("department")}>
                <SortableHeader column={sortColumn("department")}>학과</SortableHeader>
              </TableHead>
              <TableHead>1지망 부서</TableHead>
              <TableHead>2지망 부서</TableHead>
              <TableHead aria-sort={ariaSort("submittedAt")}>
                <SortableHeader column={sortColumn("submittedAt")}>제출 시각</SortableHeader>
              </TableHead>
              <TableHead className="w-14">
                <span className="sr-only">작업</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!loading && data.content.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground h-28">
                  조건에 맞는 지원서가 없습니다.
                </TableCell>
              </TableRow>
            ) : (
              data.content.map((item) => (
                <TableRow key={item.application_id}>
                  <TableCell className="font-medium">
                    {item.applicant_name}
                  </TableCell>
                  <TableCell>{item.applicant_department ?? "-"}</TableCell>
                  <TableCell>{departmentName(item, 1)}</TableCell>
                  <TableCell>{departmentName(item, 2)}</TableCell>
                  <TableCell>{dateLabel(item.submitted_at)}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground h-8 w-8"
                          disabled={detailLoading}
                          aria-label={`${item.applicant_name} 작업 메뉴`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem
                          onSelect={() => void openDetail(item.application_id)}
                        >
                          지원서 보기
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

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
