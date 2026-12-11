"use client";
import { DropdownMenuItem } from "@/components/list/dropdown-menu";
import { DataTable } from "@/components/list/data-table";
import { SearchBar } from "@/components/list/search-bar";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/Toast";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { addHoursToDateTime, formatDateTimeLabel, toDateTimeMs, toLocalDateTime } from "@/utils/datetime";
import type { Semester } from "@core/api/semester";
import { handleApiError } from "@core/utils/api-client";
import { getObjectParticle } from "@core/utils/korean-particle";
import { InlineLoadingState } from "@ui/components/server";
import type { CreateHackathonRequest, HackathonStatus, UpdateHackathonRequest } from "@core/types/hackathon";
import { ClipboardList, Download, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createHackathon, deleteHackathon, fetchSubmissionStatuses, updateHackathon, updateHackathonStatus } from "./api";
import { columns } from "./columns";
import { HACKATHON_STATUS_LABELS, type Hackathon, type HackathonFormState, type SubmissionStatus } from "./types";
import { ACTION_VISIBILITY, EMPTY_FORM, filterHackathons, getNextStatus, toDateInputValue, toDateTimeAtEndOfDay, toDateTimeAtStartOfDay, toFormState, toPresentationDownloadUrl } from "./utils";

interface HackathonViewProps {
  initialData: Hackathon[];
  activeSemester?: Semester;
}

function formatDateOnlyLabel(value?: string) {
  if (!value) return "-";
  return value.split("T")[0]?.replaceAll("-", ". ") ?? "-";
}

export function HackathonView({
  initialData,
  activeSemester,
}: HackathonViewProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");

  // 생성/수정 다이얼로그
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingHackathon, setEditingHackathon] = useState<Hackathon | null>(
    null,
  );
  const [form, setForm] = useState<HackathonFormState>({ ...EMPTY_FORM });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 상태 변경 다이얼로그
  const [statusTarget, setStatusTarget] = useState<Hackathon | null>(null);
  const [selectedStatus, setSelectedStatus] =
    useState<HackathonStatus>("RECRUITING");
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // 삭제 다이얼로그
  const [deleteTarget, setDeleteTarget] = useState<Hackathon | null>(null);
  const [deleting, setDeleting] = useState(false);

  // 제출물 현황 다이얼로그
  const [submissionTarget, setSubmissionTarget] = useState<Hackathon | null>(
    null,
  );
  const [submissionStatuses, setSubmissionStatuses] = useState<
    SubmissionStatus[]
  >([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  const filteredData = filterHackathons(initialData, searchQuery);
  const updateForm = <K extends keyof HackathonFormState>(
    field: K,
    value: HackathonFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError(null);
  };

  const handleOpenCreate = () => {
    setEditingHackathon(null);
    setForm({
      ...EMPTY_FORM,
      ...(activeSemester
        ? {
            held_year: String(activeSemester.act_year),
            held_semester: String(activeSemester.act_semester),
          }
        : {}),
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (hackathon: Hackathon) => {
    setEditingHackathon(hackathon);
    setForm(toFormState(hackathon));
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleFormOpenChange = (open: boolean) => {
    setIsFormOpen(open);
    if (!open) {
      setEditingHackathon(null);
      setForm({ ...EMPTY_FORM });
    }
  };

  const handleSubmitForm = async () => {
    const recruitStartsAt = toDateTimeAtStartOfDay(form.recruit_starts_at);
    const recruitEndsAt = toDateTimeAtEndOfDay(form.team_building_starts_at);
    const teamBuildingStartsAt = toDateTimeAtStartOfDay(
      form.team_building_starts_at,
    );
    const startsAt = toLocalDateTime(form.starts_at);
    const durationHours = Number(form.duration_hours);
    const endsAt = addHoursToDateTime(form.starts_at, durationHours);

    if (!recruitStartsAt || !teamBuildingStartsAt || !startsAt) {
      setFormError("모집 시작/팀 구성 시작/해커톤 시작 일시를 입력해주세요.");
      return;
    }

    if (
      !Number.isFinite(durationHours) ||
      durationHours < 1 ||
      !Number.isInteger(durationHours * 2) ||
      !endsAt
    ) {
      setFormError("진행 시간은 1시간 이상의 0.5시간 단위로 입력해주세요.");
      return;
    }

    const recruitStartsAtMs = toDateTimeMs(recruitStartsAt ?? "");
    const teamBuildingStartsAtMs = toDateTimeMs(teamBuildingStartsAt ?? "");
    const startsAtMs = toDateTimeMs(form.starts_at);

    if (
      recruitStartsAtMs === null ||
      teamBuildingStartsAtMs === null ||
      startsAtMs === null
    ) {
      setFormError("일시 형식을 확인해주세요.");
      return;
    }

    if (recruitStartsAtMs >= teamBuildingStartsAtMs) {
      setFormError("모집 시작은 팀 구성 시작보다 빨라야 합니다.");
      return;
    }

    if (teamBuildingStartsAtMs >= startsAtMs) {
      setFormError("팀 구성 시작은 해커톤 시작보다 빨라야 합니다.");
      return;
    }

    try {
      setSubmitting(true);

      if (editingHackathon) {
        const body: UpdateHackathonRequest = {
          title: form.title.trim() || undefined,
          description: form.description.trim() || undefined,
          location: form.location.trim() || undefined,
          recruit_starts_at: recruitStartsAt,
          recruit_ends_at: recruitEndsAt,
          team_building_starts_at: teamBuildingStartsAt,
          team_building_ends_at: startsAt,
          starts_at: startsAt,
          ends_at: endsAt,
        };
        await updateHackathon(editingHackathon.hackathon_id, body);
        toast.success("해커톤 정보를 수정했습니다.");
      } else {
        const heldYear = Number(form.held_year);
        const heldSemester = Number(form.held_semester);
        const title = form.title.trim();

        if (
          !Number.isInteger(heldYear) ||
          heldYear < 1 ||
          !Number.isInteger(heldSemester) ||
          heldSemester < 1 ||
          heldSemester > 2
        ) {
          setFormError("연도와 학기를 올바르게 입력해주세요.");
          setSubmitting(false);
          return;
        }
        if (
          activeSemester &&
          (heldYear !== activeSemester.act_year ||
            heldSemester !== activeSemester.act_semester)
        ) {
          setFormError(
            `해커톤은 현재 활동 학기 대회만 생성할 수 있습니다.`,
          );
          setSubmitting(false);
          return;
        }
        if (!title) {
          setFormError("해커톤명을 입력해주세요.");
          setSubmitting(false);
          return;
        }

        const body: CreateHackathonRequest = {
          held_year: heldYear,
          held_semester: heldSemester,
          title,
          description: form.description.trim() || undefined,
          location: form.location.trim() || undefined,
          recruit_starts_at: recruitStartsAt,
          recruit_ends_at: recruitEndsAt,
          team_building_starts_at: teamBuildingStartsAt,
          team_building_ends_at: startsAt,
          starts_at: startsAt,
          ends_at: endsAt,
        };
        await createHackathon(body);
        toast.success("해커톤을 생성했습니다.");
      }

      handleFormOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenStatus = (hackathon: Hackathon) => {
    const nextStatus = getNextStatus(hackathon.status);
    if (!nextStatus) {
      toast.inlineError("더 이상 변경할 수 있는 다음 상태가 없습니다.");
      return;
    }
    setStatusTarget(hackathon);
    setSelectedStatus(nextStatus);
  };

  const handleSubmitStatus = async () => {
    if (!statusTarget) return;
    try {
      setSubmittingStatus(true);
      await updateHackathonStatus(statusTarget.hackathon_id, selectedStatus);
      setStatusTarget(null);
      toast.success("해커톤 상태를 변경했습니다.", {
        description: HACKATHON_STATUS_LABELS[selectedStatus],
      });
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await deleteHackathon(deleteTarget.hackathon_id);
      setDeleteTarget(null);
      toast.success("해커톤을 삭제했습니다.");
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenSubmissions = async (hackathon: Hackathon) => {
    setSubmissionTarget(hackathon);
    setSubmissionStatuses([]);
    setLoadingSubmissions(true);
    try {
      const data = await fetchSubmissionStatuses(hackathon.hackathon_id);
      setSubmissionStatuses(data);
    } catch (error) {
      toast.inlineError(await handleApiError(error));
      setSubmissionTarget(null);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const submittedCount = submissionStatuses.filter((s) => s.submitted).length;
  const formDurationHours = Number(form.duration_hours);
  const calculatedHackathonEndsAt =
    Number.isFinite(formDurationHours) && formDurationHours > 0
      ? addHoursToDateTime(form.starts_at, formDurationHours)
      : undefined;

  const scheduleSummary = [
    {
      label: "참가자 모집 시작",
      value: formatDateOnlyLabel(form.recruit_starts_at),
    },
    {
      label: "팀 구성 시작",
      value: formatDateOnlyLabel(form.team_building_starts_at),
    },
    { label: "대회 시작", value: formatDateTimeLabel(form.starts_at) },
    {
      label: "참가자 모집 종료",
      value: formatDateOnlyLabel(
        toDateTimeAtEndOfDay(form.team_building_starts_at),
      ),
    },
    {
      label: "팀 구성 종료",
      value: formatDateOnlyLabel(form.starts_at),
    },
    { label: "대회 종료", value: formatDateTimeLabel(calculatedHackathonEndsAt) },
  ];
  return (
    <div className="space-y-6 p-4 sm:p-6 md:p-8">
      <PageHeader
        title="해커톤 관리"
        description="해커톤을 생성하고 상태와 제출 현황을 관리할 수 있습니다."
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="해커톤 제목/장소/기수 검색"
          />
          <Button className="ml-auto" onClick={handleOpenCreate}>
            <Plus className="mr-2 h-4 w-4" />새 해커톤 만들기
          </Button>
        </div>

        <DataTable
          columns={columns}
          data={filteredData}
          renderRowActions={(hackathon) => {
            const actions = ACTION_VISIBILITY[hackathon.status];
            return (
              <>
                {actions.manage && (
                  <DropdownMenuItem
                    onClick={() =>
                      router.push(`/hackathon/${hackathon.hackathon_id}`)
                    }
                  >
                    상세 관리
                  </DropdownMenuItem>
                )}
                {actions.edit && (
                  <DropdownMenuItem onClick={() => handleOpenEdit(hackathon)}>
                    정보 수정
                  </DropdownMenuItem>
                )}
                {actions.status && (
                  <DropdownMenuItem onClick={() => handleOpenStatus(hackathon)}>
                    상태 변경
                  </DropdownMenuItem>
                )}
                {actions.submissions && (
                  <DropdownMenuItem
                    onClick={() => void handleOpenSubmissions(hackathon)}
                  >
                    제출물 현황
                  </DropdownMenuItem>
                )}
                {actions.delete && (
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setDeleteTarget(hackathon)}
                  >
                    삭제
                  </DropdownMenuItem>
                )}
              </>
            );
          }}
        />
      </div>

      {/* 생성/수정 다이얼로그 */}
      <Dialog open={isFormOpen} onOpenChange={handleFormOpenChange}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingHackathon ? "해커톤 정보 수정" : "해커톤 추가"}
            </DialogTitle>
            <DialogDescription>
              {editingHackathon
                ? "해커톤 정보를 수정합니다."
                : "새 해커톤을 생성합니다."}
            </DialogDescription>
          </DialogHeader>

          <form
            noValidate
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmitForm();
            }}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="held-year">연도</Label>
                <Input
                  id="held-year"
                  type="number"
                  value={form.held_year}
                  disabled={submitting || editingHackathon !== null}
                  onChange={(e) => updateForm("held_year", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>학기</Label>
                <Select
                  value={form.held_semester}
                  disabled={submitting || editingHackathon !== null}
                  onValueChange={(value) => updateForm("held_semester", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1학기</SelectItem>
                    <SelectItem value="2">2학기</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">제목</Label>
              <Input
                id="title"
                value={form.title}
                disabled={submitting}
                onChange={(e) => updateForm("title", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">설명</Label>
              <Textarea
                id="description"
                className="min-h-24"
                placeholder="마크다운 문법을 사용할 수 있습니다."
                value={form.description}
                disabled={submitting}
                onChange={(e) => updateForm("description", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">장소</Label>
              <Input
                id="location"
                value={form.location}
                disabled={submitting}
                onChange={(e) => updateForm("location", e.target.value)}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="recruit-start">
                  모집 시작{" "}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="recruit-start"
                  type="date"
                  value={toDateInputValue(form.recruit_starts_at)}
                  disabled={submitting}
                  onChange={(e) =>
                    updateForm("recruit_starts_at", e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="team-start">
                  팀 구성 시작{" "}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="team-start"
                  type="date"
                  value={toDateInputValue(form.team_building_starts_at)}
                  disabled={submitting}
                  onChange={(e) =>
                    updateForm("team_building_starts_at", e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="starts-at">
                  시작 일시{" "}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="starts-at"
                  type="datetime-local"
                  value={form.starts_at}
                  disabled={submitting}
                  onChange={(e) => updateForm("starts_at", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration-hours">
                  진행 시간{" "}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <div className="relative">
                  <Input
                    id="duration-hours"
                    type="number"
                    min={1}
                    step={0.5}
                    className="pr-12"
                    value={form.duration_hours}
                    disabled={submitting}
                    onChange={(e) =>
                      updateForm("duration_hours", e.target.value)
                    }
                  />
                  <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
                    시간
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-muted/40 rounded-md border p-4">
              <div className="grid gap-3 text-sm md:grid-cols-3">
                {scheduleSummary.map(({ label, value }) => (
                  <div key={label} className="space-y-1">
                    <p className="text-muted-foreground">{label}</p>
                    <p className="font-medium">{value}</p>
                  </div>
                ))}
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-destructive text-sm">
                {formError}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => handleFormOpenChange(false)}
              >
                취소
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingHackathon ? "저장" : "생성"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 상태 변경 다이얼로그 */}
      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>해커톤 상태 변경</DialogTitle>
            <DialogDescription>
              {statusTarget?.title ?? "해커톤"}의 진행 상태를 변경합니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label>상태</Label>
            <Select
              value={selectedStatus}
              onValueChange={(value) =>
                setSelectedStatus(value as HackathonStatus)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusTarget && getNextStatus(statusTarget.status) && (
                  <SelectItem value={getNextStatus(statusTarget.status)!}>
                    {
                      HACKATHON_STATUS_LABELS[
                        getNextStatus(statusTarget.status)!
                      ]
                    }
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submittingStatus}
              onClick={() => setStatusTarget(null)}
            >
              취소
            </Button>
            <Button
              type="button"
              disabled={submittingStatus}
              onClick={() => void handleSubmitStatus()}
            >
              {submittingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
              변경
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 삭제 다이얼로그 */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>해커톤 삭제</DialogTitle>
            <DialogDescription>
              {`${deleteTarget?.title ?? "선택한 해커톤"}${getObjectParticle(deleteTarget?.title ?? "선택한 해커톤")} 삭제합니다. 삭제 후에는 복구할 수 없습니다.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              취소
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              삭제
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 제출물 현황 다이얼로그 */}
      <Dialog
        open={submissionTarget !== null}
        onOpenChange={(open) => {
          if (!open) setSubmissionTarget(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              제출물 현황
            </DialogTitle>
            <DialogDescription>
              {submissionTarget?.title ?? "해커톤"}의 팀별 제출 현황입니다.
            </DialogDescription>
          </DialogHeader>

          {loadingSubmissions ? (
            <InlineLoadingState
              message="제출 현황을 불러오는 중입니다."
              className="py-8"
              textAlign="left"
              textToneClassName="text-muted-foreground"
            />
          ) : submissionStatuses.length === 0 ? (
            <div className="text-muted-foreground py-8 text-center text-sm">
              제출 현황이 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-muted-foreground text-sm">
                총 {submissionStatuses.length}팀 중 {submittedCount}팀 제출 완료
              </div>
              <div className="divide-border divide-y rounded-md border">
                {submissionStatuses.map((status) => {
                  const presentationDownloadUrl = toPresentationDownloadUrl(
                    status.submission?.presentation_file,
                  );

                  return (
                    <div
                      key={status.hackathon_team_id}
                      className="flex items-center justify-between gap-4 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {status.team_name}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {status.leader_name} · {status.member_count}명
                          {status.submission
                            ? ` · ${status.submission.project_name}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {presentationDownloadUrl && (
                          <Button asChild size="sm" variant="outline">
                            <a href={presentationDownloadUrl}>
                              <Download className="h-4 w-4" />
                              발표 자료
                            </a>
                          </Button>
                        )}
                        <Badge
                          variant="outline"
                          className={
                            status.submitted
                              ? "border-border-success bg-success-5 text-text-success"
                              : "border-border-gray bg-surface-gray-subtler text-text-subtle"
                          }
                        >
                          {status.submitted ? "제출 완료" : "미제출"}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSubmissionTarget(null)}
            >
              닫기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
