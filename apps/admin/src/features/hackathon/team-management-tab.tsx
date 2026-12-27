"use client";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/list/search-bar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AdminTeam, CompetitionType, Participant } from "@core/types/hackathon";
import { Check, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { COMPETITION_TYPE_LABELS, TEAM_STATUS_LABELS } from "./management/types";

type TeamManagementTabProps = {
  teams: AdminTeam[];
  participants: Participant[];
  editable: boolean;
  onCreate: (
    label: string,
    competitionType: CompetitionType,
    userIds: number[],
    leaderId: number,
  ) => Promise<void>;
  onRename: (teamId: number, label: string) => Promise<void>;
  onSetMembers: (
    teamId: number,
    userIds: number[],
    leaderId: number,
  ) => Promise<void>;
  onConfirm: (teamId: number, confirmed: boolean) => Promise<void>;
  onDelete: (teamId: number) => Promise<void>;
};

function studyGroupLabel(participant: Participant) {
  return (
    participant.studies
      ?.map((study) => study.study_name)
      .filter(Boolean)
      .join(", ") || "자율부원"
  );
}

function isMentor(participant: Participant) {
  return participant.studies?.some((study) => study.role === "MENTOR") ?? false;
}

function compareMentorPriority(a: Participant, b: Participant) {
  return Number(isMentor(b)) - Number(isMentor(a));
}

function ParticipantDisplayName({ participant }: { participant: Participant }) {
  return (
    <>
      {participant.user_name}{" "}
      <span className="text-muted-foreground font-normal">
        ({participant.user_id})
      </span>
      {isMentor(participant) && " (멘토)"}
    </>
  );
}

export function TeamManagementTab({
  teams,
  participants,
  editable,
  onCreate,
  onRename,
  onSetMembers,
  onConfirm,
  onDelete,
}: TeamManagementTabProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [competitionType, setCompetitionType] =
    useState<CompetitionType>("HACKATHON");
  const [editingTeam, setEditingTeam] = useState<AdminTeam | null>(null);
  const [draftLabel, setDraftLabel] = useState("");
  const [assignTeam, setAssignTeam] = useState<AdminTeam | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminTeam | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [leaderId, setLeaderId] = useState<number | undefined>();
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const activeParticipants = participants.filter(
    (participant) => participant.status === "REGISTERED",
  );
  const assignedIds = useMemo(
    () =>
      new Set(
        teams.flatMap((team) => team.members.map((member) => member.user_id)),
      ),
    [teams],
  );
  const unassigned = activeParticipants.filter(
    (participant) => !assignedIds.has(participant.user_id),
  );
  const groupedUnassigned = useMemo(() => {
    const groups = new Map<string, Participant[]>();
    for (const participant of unassigned) {
      const key = participant.independent_team
        ? "별도 팀 참가"
        : studyGroupLabel(participant);
      groups.set(key, [...(groups.get(key) ?? []), participant]);
    }
    return Array.from(groups.entries())
      .map(
        ([group, members]) =>
          [group, members.sort(compareMentorPriority)] as const,
      )
      .sort(([a], [b]) => a.localeCompare(b, "ko"));
  }, [unassigned]);
  const candidateCompetitionType =
    assignTeam?.competition_type ?? (createOpen ? competitionType : null);
  const candidates = candidateCompetitionType
    ? activeParticipants
        .filter(
          (participant) =>
            participant.competition_type === candidateCompetitionType,
        )
        .filter(
          (participant) =>
            assignTeam !== null || !assignedIds.has(participant.user_id),
        )
        .filter((participant) =>
          `${participant.user_name} ${participant.user_id} ${studyGroupLabel(participant)} ${participant.preferred_teammates ?? ""}`
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
        )
        .sort(
          (a, b) =>
            studyGroupLabel(a).localeCompare(studyGroupLabel(b), "ko") ||
            compareMentorPriority(a, b) ||
            a.user_name.localeCompare(b.user_name, "ko"),
        )
    : [];

  const openAssignment = (team: AdminTeam) => {
    setAssignTeam(team);
    const ids = team.members.map((member) => member.user_id);
    setSelectedIds(ids);
    setLeaderId(team.leader_id ?? ids[0]);
    setSearch("");
  };

  const toggleSelected = (userId: number) => {
    setSelectedIds((current) => {
      const next = current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId];
      setLeaderId((currentLeader) =>
        currentLeader && next.includes(currentLeader) ? currentLeader : next[0],
      );
      return next;
    });
  };

  const save = async (action: () => Promise<void>, close: () => void) => {
    try {
      setSaving(true);
      await action();
      close();
    } catch {
      // Parent displays the API error; keep the dialog open so the user can retry.
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      {!editable && (
        <p className="bg-muted rounded-md border p-3 text-sm">
          대회 시작 전까지만 팀을 편성하거나 확정을 변경할 수 있습니다.
        </p>
      )}

      <section className="rounded-lg border p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">미배정 참가자</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              스터디 또는 별도 팀 신청 유형별로 모아 봅니다.
            </p>
          </div>
          <Button
            onClick={() => {
              setLabel("");
              setCompetitionType("HACKATHON");
              setSelectedIds([]);
              setLeaderId(undefined);
              setSearch("");
              setCreateOpen(true);
            }}
            disabled={!editable}
          >
            <Plus className="mr-2 h-4 w-4" />팀 생성
          </Button>
        </div>
        {groupedUnassigned.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {groupedUnassigned.map(([group, groupParticipants]) => (
              <div key={group} className="bg-muted/50 rounded-md p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="font-medium">{group}</p>
                  <span className="text-muted-foreground text-xs">
                    {groupParticipants.length}명
                  </span>
                </div>
                <ul className="text-sm">
                  {groupParticipants.map((participant) => (
                    <li
                      key={participant.participant_id}
                      className="flex flex-wrap justify-between gap-x-3 py-1"
                    >
                      <span>
                        <ParticipantDisplayName participant={participant} />
                        {participant.independent_team && (
                          <span className="text-muted-foreground ml-2">
                            {studyGroupLabel(participant)}
                          </span>
                        )}
                      </span>
                      <span className="text-muted-foreground">
                        {COMPETITION_TYPE_LABELS[participant.competition_type]}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground py-5 text-center text-sm">
            미배정 참가자가 없습니다.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">편성 팀</h3>
          <span className="text-muted-foreground text-sm">
            {teams.length}팀
          </span>
        </div>
        {teams.length ? (
          teams.map((team) => (
            <article
              key={team.hackathon_team_id}
              className="rounded-lg border p-4"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-semibold">{team.management_label}</h4>
                    <span className="rounded-full border px-2 py-0.5 text-xs">
                      {COMPETITION_TYPE_LABELS[team.competition_type]}
                    </span>
                    <span className="rounded-full border px-2 py-0.5 text-xs">
                      {TEAM_STATUS_LABELS[team.status]}
                    </span>
                  </div>
                  <p className="text-muted-foreground mt-2 flex items-center gap-1 text-sm">
                    <Users className="h-4 w-4" />
                    {team.member_count}명
                    {team.leader_name
                      ? ` · 팀장 ${team.leader_name}`
                      : " · 팀장 미지정"}
                  </p>
                  <p className="mt-2 text-sm">
                    {team.members
                      .map((member) => member.user_name)
                      .join(", ") || "팀원이 배정되지 않았습니다."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!editable}
                    onClick={() => openAssignment(team)}
                  >
                    팀원 편성
                  </Button>
                  <Button
                    variant={
                      team.status === "CONFIRMED" ? "secondary" : "default"
                    }
                    size="sm"
                    disabled={
                      !editable ||
                      team.member_count === 0 ||
                      team.leader_id == null
                    }
                    onClick={() =>
                      void save(
                        () =>
                          onConfirm(
                            team.hackathon_team_id,
                            team.status !== "CONFIRMED",
                          ),
                        () => {},
                      )
                    }
                  >
                    <Check className="mr-1 h-4 w-4" />
                    {team.status === "CONFIRMED"
                      ? "확정 취소"
                      : team.leader_id == null
                        ? "팀장 지정 필요"
                        : "팀 확정"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${team.management_label} 이름 수정`}
                    disabled={!editable}
                    onClick={() => {
                      setEditingTeam(team);
                      setDraftLabel(team.management_label);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${team.management_label} 삭제`}
                    disabled={!editable}
                    onClick={() => setDeleteTarget(team)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </article>
          ))
        ) : (
          <p className="text-muted-foreground rounded-lg border py-10 text-center text-sm">
            아직 편성된 팀이 없습니다.
          </p>
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>팀 생성</DialogTitle>
            <DialogDescription>
              대회 유형을 정하고 참가자와 팀장을 선택합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="managed-team-label">스터디명 / 연합 팀명</Label>
              <Input
                id="managed-team-label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="예: 백엔드 스터디 또는 자율1팀"
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="managed-team-type">대회 유형</Label>
              <Select
                value={competitionType}
                onValueChange={(value) => {
                  setCompetitionType(value as CompetitionType);
                  setSelectedIds([]);
                  setLeaderId(undefined);
                  setSearch("");
                }}
              >
                <SelectTrigger id="managed-team-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HACKATHON">해커톤</SelectItem>
                  <SelectItem value="IDEATHON">아이디어톤</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-team-members">팀원 선택</Label>
              <SearchBar
                id="create-team-members"
                value={search}
                onChange={setSearch}
                placeholder="이름/학번/스터디명/희망 팀원으로 검색해 보세요"
                fullWidth
              />
              <div className="max-h-[32vh] space-y-2 overflow-y-auto rounded-md border p-2">
                {candidates.map((participant) => {
                  const checked = selectedIds.includes(participant.user_id);
                  return (
                    <label
                      key={participant.participant_id}
                      className="hover:bg-muted flex cursor-pointer items-center gap-3 rounded-md p-2"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelected(participant.user_id)}
                        className="h-4 w-4 shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">
                            <ParticipantDisplayName participant={participant} />
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {participant.independent_team
                              ? `별도 팀 참가 · ${studyGroupLabel(participant)}`
                              : studyGroupLabel(participant)}
                          </span>
                        </span>
                        {participant.preferred_teammates && (
                          <span className="text-muted-foreground mt-1 block whitespace-pre-wrap text-xs">
                            희망 팀원: {participant.preferred_teammates}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
                {!candidates.length && (
                  <p className="text-muted-foreground py-6 text-center text-sm">
                    해당 대회 유형의 신청자가 없습니다.
                  </p>
                )}
              </div>
            </div>
            {selectedIds.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="create-team-leader">팀장</Label>
                <Select
                  value={leaderId == null ? undefined : String(leaderId)}
                  onValueChange={(value) => setLeaderId(Number(value))}
                >
                  <SelectTrigger id="create-team-leader">
                    <SelectValue placeholder="팀장 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedIds.map((id) => (
                      <SelectItem key={id} value={String(id)}>
                        {activeParticipants.find(
                          (participant) => participant.user_id === id,
                        )?.user_name ?? id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              취소
            </Button>
            <Button
              disabled={
                !label.trim() || !selectedIds.length || !leaderId || saving
              }
              onClick={() =>
                void save(
                  () =>
                    onCreate(
                      label.trim(),
                      competitionType,
                      selectedIds,
                      leaderId!,
                    ),
                  () => {
                    setCreateOpen(false);
                    setSelectedIds([]);
                    setLeaderId(undefined);
                  },
                )
              }
            >
              만들기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>팀 삭제</DialogTitle>
            <DialogDescription>
              {deleteTarget?.management_label} 팀을 삭제하고 소속 참가자를
              미배정 상태로 돌립니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              취소
            </Button>
            <Button
              variant="destructive"
              disabled={saving || !deleteTarget}
              onClick={() =>
                deleteTarget &&
                void save(
                  () => onDelete(deleteTarget.hackathon_team_id),
                  () => setDeleteTarget(null),
                )
              }
            >
              팀 삭제
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingTeam !== null}
        onOpenChange={(open) => !open && setEditingTeam(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>팀 이름 수정</DialogTitle>
            <DialogDescription>
              기본적으로 소속 스터디명을 사용하고, 여러 스터디를 합친 팀은
              자율1팀처럼 입력해주세요.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="edit-managed-team-label">스터디명 / 연합 팀명</Label>
            <Input
              id="edit-managed-team-label"
              value={draftLabel}
              onChange={(event) => setDraftLabel(event.target.value)}
              maxLength={100}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTeam(null)}>
              취소
            </Button>
            <Button
              disabled={!draftLabel.trim() || saving || !editingTeam}
              onClick={() =>
                editingTeam &&
                void save(
                  () =>
                    onRename(editingTeam.hackathon_team_id, draftLabel.trim()),
                  () => setEditingTeam(null),
                )
              }
            >
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={assignTeam !== null}
        onOpenChange={(open) => !open && setAssignTeam(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{assignTeam?.management_label} 팀원 편성</DialogTitle>
            <DialogDescription>
              {assignTeam &&
                COMPETITION_TYPE_LABELS[assignTeam.competition_type]}{" "}
              신청자 중 팀원을 골라주세요. 다른 팀에 배정된 참가자를 선택하면
              기존 팀에서 이동합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="이름/학번/스터디 이름/희망 팀원으로 검색해 보세요"
              ariaLabel="팀원 검색"
              fullWidth
            />
            <div className="max-h-[45vh] space-y-2 overflow-y-auto rounded-md border p-2">
              {candidates.map((participant) => {
                const checked = selectedIds.includes(participant.user_id);
                return (
                  <label
                    key={participant.participant_id}
                    className="hover:bg-muted flex cursor-pointer items-center gap-3 rounded-md p-2"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelected(participant.user_id)}
                      className="h-4 w-4 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">
                          <ParticipantDisplayName participant={participant} />
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {participant.independent_team
                            ? `별도 팀 참가 · ${studyGroupLabel(participant)}`
                            : studyGroupLabel(participant)}
                        </span>
                      </span>
                      {participant.preferred_teammates && (
                        <span className="text-muted-foreground mt-1 block whitespace-pre-wrap text-xs">
                          희망 팀원: {participant.preferred_teammates}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
              {!candidates.length && (
                <p className="text-muted-foreground py-8 text-center text-sm">
                  조건에 맞는 신청자가 없습니다.
                </p>
              )}
            </div>
            {selectedIds.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="managed-team-leader">팀장</Label>
                <Select
                  value={leaderId == null ? undefined : String(leaderId)}
                  onValueChange={(value) => setLeaderId(Number(value))}
                >
                  <SelectTrigger id="managed-team-leader">
                    <SelectValue placeholder="팀장 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedIds.map((id) => (
                      <SelectItem key={id} value={String(id)}>
                        {activeParticipants.find(
                          (participant) => participant.user_id === id,
                        )?.user_name ?? id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignTeam(null)}>
              취소
            </Button>
            <Button
              disabled={
                saving || !assignTeam || !selectedIds.length || leaderId == null
              }
              onClick={() =>
                assignTeam &&
                void save(
                  () =>
                    onSetMembers(
                      assignTeam.hackathon_team_id,
                      selectedIds,
                      leaderId!,
                    ),
                  () => setAssignTeam(null),
                )
              }
            >
              편성 저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
