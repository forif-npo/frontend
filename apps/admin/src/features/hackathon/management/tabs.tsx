"use client";
import { SearchBar } from "@/components/list/search-bar";
import { DataTable } from "@/components/list/data-table";
import { DropdownMenuItem } from "@/components/list/dropdown-menu";
import { SortableHeader } from "@/components/list/sortable-header";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@ui/components/server";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { AdminTeam, Award, Criterion, EvaluationSummary, Participant, ParticipantStatus, Team } from "@core/types/hackathon";
import { Download, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "@/components/ui/Toast";
import * as XLSX from "xlsx";
import { COMPETITION_TYPE_LABELS, PARTICIPANT_STATUS_LABELS, TEAM_STATUS_LABELS, formatDate, formatScore } from "./types";

function downloadExcel(
  rows: Record<string, string | number>[],
  sheetName: string,
  filePrefix: string,
) {
  if (rows.length === 0) {
    toast.inlineError("다운로드할 데이터가 없습니다.");
    return;
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  const date = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filePrefix}_${date}.xlsx`);
}

function getSortedTeamMembers(members: Team["members"]) {
  return [...members].sort((left, right) => {
    if (left.role === "LEADER" && right.role !== "LEADER") return -1;
    if (left.role !== "LEADER" && right.role === "LEADER") return 1;

    return left.user_name.localeCompare(right.user_name, "ko");
  });
}

function formatTeamMembers(members: Team["members"]) {
  return getSortedTeamMembers(members)
    .map(
      (member) =>
        `${member.user_name}${member.role === "LEADER" ? "(팀장)" : ""}`,
    )
    .join(", ");
}

export function ParticipantsTab({
  participants,
  teams = [],
}: {
  participants: Participant[];
  teams?: AdminTeam[];
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ParticipantStatus | "ALL">(
    "ALL",
  );
  const [studyFilter, setStudyFilter] = useState<string>("ALL");

  const studyOptions = useMemo(() => {
    const optionMap = new Map<number, string>();

    participants.forEach((participant) => {
      participant.studies?.forEach((study) => {
        optionMap.set(study.study_id, study.study_name ?? "이름 없는 스터디");
      });
    });

    return Array.from(optionMap.entries())
      .map(([studyId, studyName]) => ({ studyId, studyName }))
      .sort((a, b) => a.studyName.localeCompare(b.studyName, "ko"));
  }, [participants]);

  const teamLabelByUserId = useMemo(() => {
    const labels = new Map<number, string>();
    for (const team of teams) {
      for (const member of team.members) {
        labels.set(member.user_id, team.management_label);
      }
    }
    return labels;
  }, [teams]);

  const filteredParticipants = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return participants.filter((participant) => {
      const studies = participant.studies ?? [];
      const userName = participant.user_name ?? "";
      const matchesSearch =
        keyword.length === 0 ||
        userName.toLowerCase().includes(keyword) ||
        String(participant.user_id).includes(keyword) ||
        studies.some((study) =>
          (study.study_name ?? "").toLowerCase().includes(keyword),
        );

      const matchesStatus =
        statusFilter === "ALL" || participant.status === statusFilter;

      const matchesStudy =
        studyFilter === "ALL" ||
        studies.some((study) => String(study.study_id) === studyFilter);

      return matchesSearch && matchesStatus && matchesStudy;
    });
  }, [participants, search, statusFilter, studyFilter]);

  const handleDownloadExcel = () => {
    downloadExcel(
      filteredParticipants.map((participant) => ({
        이름: participant.user_name ?? "-",
        학번: participant.user_id,
        대회유형: COMPETITION_TYPE_LABELS[participant.competition_type],
        참가방식: participant.independent_team ? "별도 팀" : "소속 스터디",
        스터디:
          (participant.studies ?? [])
            .map(
              (study) =>
                `${study.study_name ?? "-"}${study.role === "MENTOR" ? "(멘토)" : ""}`,
            )
            .join(", ") || "-",
        희망팀원: participant.independent_team
          ? (participant.preferred_teammates ?? "-")
          : "-",
        팀: teamLabelByUserId.get(participant.user_id) ?? "미배정",
        상태: PARTICIPANT_STATUS_LABELS[participant.status],
        등록일: formatDate(participant.registered_at),
      })),
      "참가자",
      "hackathon_participants",
    );
  };

  const columns = useMemo<ColumnDef<Participant>[]>(
    () => [
      {
        accessorKey: "user_name",
        header: ({ column }) => (
          <SortableHeader column={column}>이름</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">{row.original.user_name ?? "-"}</div>
        ),
      },
      {
        accessorKey: "user_id",
        header: ({ column }) => (
          <SortableHeader column={column}>학번</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">{row.original.user_id}</div>
        ),
      },
      {
        id: "studies",
        accessorFn: (participant) =>
          (participant.studies ?? [])
            .map((study) => study.study_name ?? "")
            .join(" "),
        header: ({ column }) => (
          <SortableHeader column={column}>스터디</SortableHeader>
        ),
        size: 360,
        minSize: 300,
        cell: ({ row }) => {
          const studies = row.original.studies ?? [];
          return studies.length > 0 ? (
            <div className="text-center">
              {studies
                .map(
                  (study) =>
                    `${study.study_name ?? "-"}${study.role === "MENTOR" ? "(멘토)" : ""}`,
                )
                .join(", ")}
            </div>
          ) : (
            <div className="text-center">-</div>
          );
        },
      },
      {
        id: "competition_type",
        accessorFn: (participant) =>
          COMPETITION_TYPE_LABELS[participant.competition_type],
        header: ({ column }) => (
          <SortableHeader column={column}>대회 유형</SortableHeader>
        ),
        size: 120,
        minSize: 120,
        cell: ({ row }) => (
          <div className="text-center">
            {COMPETITION_TYPE_LABELS[row.original.competition_type]}
          </div>
        ),
      },
      {
        id: "participation_type",
        accessorFn: (participant) =>
          participant.independent_team ? "별도 팀" : "소속 스터디",
        header: ({ column }) => (
          <SortableHeader column={column}>참가 방식</SortableHeader>
        ),
        size: 120,
        minSize: 120,
        cell: ({ row }) => (
          <div className="text-center">
            {row.original.independent_team ? "별도 팀" : "소속 스터디"}
          </div>
        ),
      },
      {
        accessorKey: "preferred_teammates",
        header: ({ column }) => (
          <SortableHeader column={column}>희망 팀원</SortableHeader>
        ),
        size: 280,
        minSize: 200,
        cell: ({ row }) => (
          <div className="max-w-72 whitespace-pre-wrap text-left">
            {row.original.independent_team
              ? row.original.preferred_teammates || "-"
              : "-"}
          </div>
        ),
      },
      {
        id: "status",
        accessorFn: (participant) =>
          PARTICIPANT_STATUS_LABELS[participant.status],
        header: ({ column }) => (
          <SortableHeader column={column}>상태</SortableHeader>
        ),
        size: 112,
        minSize: 112,
        cell: ({ row }) => (
          <div className="text-center">
            <Badge
              variant="outline"
              className={
                row.original.status === "REGISTERED"
                  ? "border-border-success bg-success-5 text-text-success"
                  : "border-border-gray bg-surface-gray-subtler text-text-subtle"
              }
            >
              {PARTICIPANT_STATUS_LABELS[row.original.status]}
            </Badge>
          </div>
        ),
      },
      {
        id: "team",
        accessorFn: (participant) =>
          teamLabelByUserId.get(participant.user_id) ?? "미배정",
        header: ({ column }) => (
          <SortableHeader column={column}>편성 팀</SortableHeader>
        ),
        size: 140,
        minSize: 120,
        cell: ({ row }) => (
          <div className="text-center">
            {teamLabelByUserId.get(row.original.user_id) ?? "미배정"}
          </div>
        ),
      },
      {
        accessorKey: "registered_at",
        header: ({ column }) => (
          <SortableHeader column={column}>등록일</SortableHeader>
        ),
        size: 160,
        minSize: 160,
        cell: ({ row }) => (
          <div className="text-center">
            {formatDate(row.original.registered_at)}
          </div>
        ),
      },
    ],
    [teamLabelByUserId],
  );

  return (
    <>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="이름, 학번, 스터디 검색"
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Select
            value={studyFilter}
            onValueChange={(value) => setStudyFilter(value)}
          >
            <SelectTrigger className="h-10 w-full sm:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">전체 스터디</SelectItem>
              {studyOptions.map((study) => (
                <SelectItem key={study.studyId} value={String(study.studyId)}>
                  {study.studyName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(value) =>
              setStatusFilter(value as ParticipantStatus | "ALL")
            }
          >
            <SelectTrigger className="h-10 w-full sm:w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">전체 상태</SelectItem>
              <SelectItem value="REGISTERED">참가</SelectItem>
              <SelectItem value="CANCELED">취소</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleDownloadExcel}
          >
            <Download className="h-4 w-4" />
            엑셀로 다운로드
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredParticipants}
        getRowId={(participant) => String(participant.participant_id)}
        emptyMessage={
          <EmptyState
            title={
              participants.length === 0
                ? "참가자가 없습니다."
                : "조건에 맞는 참가자가 없습니다."
            }
            className="py-10"
            textClassName="text-muted-foreground"
          />
        }
      />
    </>
  );
}

export function TeamsTab({
  teams,
  onDeleteTeam,
}: {
  teams: AdminTeam[];
  onDeleteTeam: (team: Team) => void;
}) {
  const handleDownloadExcel = () => {
    downloadExcel(
      teams.map((team) => ({
        팀: team.management_label,
        대회유형: COMPETITION_TYPE_LABELS[team.competition_type],
        주제: team.topic || "-",
        팀장: team.leader_name ?? "-",
        인원: `${team.member_count}명`,
        상태: TEAM_STATUS_LABELS[team.status],
        구성원: formatTeamMembers(team.members) || "-",
      })),
      "팀",
      "hackathon_teams",
    );
  };

  const columns = useMemo<ColumnDef<AdminTeam>[]>(
    () => [
      {
        accessorKey: "management_label",
        header: ({ column }) => (
          <SortableHeader column={column}>팀</SortableHeader>
        ),
        cell: ({ row }) => (
          <>
            <p>{row.original.management_label}</p>
            <p className="text-muted-foreground text-xs">
              {COMPETITION_TYPE_LABELS[row.original.competition_type]}
            </p>
          </>
        ),
      },
      {
        accessorKey: "topic",
        header: ({ column }) => (
          <SortableHeader column={column}>주제</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-left">{row.original.topic || "-"}</div>
        ),
      },
      {
        accessorKey: "leader_name",
        header: ({ column }) => (
          <SortableHeader column={column}>팀장</SortableHeader>
        ),
      },
      {
        accessorKey: "member_count",
        header: ({ column }) => (
          <SortableHeader column={column}>인원</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">{row.original.member_count}명</div>
        ),
      },
      {
        id: "status",
        accessorFn: (team) => TEAM_STATUS_LABELS[team.status],
        header: ({ column }) => (
          <SortableHeader column={column}>상태</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">
            <Badge variant="outline">
              {TEAM_STATUS_LABELS[row.original.status]}
            </Badge>
          </div>
        ),
      },
      {
        id: "members",
        accessorFn: (team) => formatTeamMembers(team.members),
        header: ({ column }) => (
          <SortableHeader column={column}>구성원</SortableHeader>
        ),
        cell: ({ row }) => formatTeamMembers(row.original.members),
      },
    ],
    [],
  );

  return (
    <>
      <div className="flex justify-end">
        <Button
          variant="outline"
          className="gap-2"
          onClick={handleDownloadExcel}
        >
          <Download className="h-4 w-4" />
          엑셀로 다운로드
        </Button>
      </div>
      <DataTable
        columns={columns}
        data={teams}
        getRowId={(team) => String(team.hackathon_team_id)}
        emptyMessage={
          <EmptyState
            title="등록된 팀이 없습니다."
            className="py-10"
            textClassName="text-muted-foreground"
          />
        }
        renderRowActions={(team) => (
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={() => onDeleteTeam(team)}
          >
            삭제
          </DropdownMenuItem>
        )}
      />
    </>
  );
}

export function CriteriaTab({
  criteria,
  onCreate,
  onImportPreviousSemester,
  importing,
  onEdit,
  onDelete,
}: {
  criteria: Criterion[];
  onCreate: () => void;
  onImportPreviousSemester: () => void;
  importing: boolean;
  onEdit: (criterion: Criterion) => void;
  onDelete: (criterion: Criterion) => void;
}) {
  const columns = useMemo<ColumnDef<Criterion>[]>(
    () => [
      {
        accessorKey: "competition_type",
        header: ({ column }) => (
          <SortableHeader column={column}>대회 유형</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">
            {COMPETITION_TYPE_LABELS[row.original.competition_type]}
          </div>
        ),
      },
      {
        accessorKey: "display_order",
        header: ({ column }) => (
          <SortableHeader column={column}>순서</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">{row.original.display_order}</div>
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <SortableHeader column={column}>항목명</SortableHeader>
        ),
        cell: ({ row }) => row.original.name,
        size: 220,
        minSize: 200,
      },
      {
        accessorKey: "description",
        header: ({ column }) => (
          <SortableHeader column={column}>기준</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="whitespace-normal text-left">
            {row.original.description || "-"}
          </div>
        ),
        size: 600,
        minSize: 500,
      },
      {
        accessorKey: "max_score",
        header: ({ column }) => (
          <SortableHeader column={column}>만점</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">{row.original.max_score}</div>
        ),
      },
      {
        accessorKey: "weight",
        header: ({ column }) => (
          <SortableHeader column={column}>배점</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">{row.original.weight}</div>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <div
        data-inline-error-actions
        className="flex flex-wrap justify-end gap-2"
      >
        <Button
          variant="outline"
          onClick={onImportPreviousSemester}
          disabled={importing}
        >
          직전 학기 기준 불러오기
        </Button>
        <Button onClick={onCreate}>
          <Plus className="mr-2 h-4 w-4" />
          평가 기준 추가
        </Button>
      </div>
      <DataTable
        columns={columns}
        data={criteria}
        getRowId={(criterion) => String(criterion.criterion_id)}
        emptyMessage={
          <EmptyState
            title="등록된 평가 기준이 없습니다."
            className="py-10"
            textClassName="text-muted-foreground"
          />
        }
        renderRowActions={(criterion) => (
          <>
            <DropdownMenuItem onClick={() => onEdit(criterion)}>
              수정
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => onDelete(criterion)}
            >
              삭제
            </DropdownMenuItem>
          </>
        )}
      />
    </>
  );
}

export function EvaluationTab({
  teams,
  summaryByTeam,
  onScore,
}: {
  teams: AdminTeam[];
  summaryByTeam: Map<number, EvaluationSummary>;
  onScore: (team: AdminTeam) => void;
}) {
  const columns = useMemo<ColumnDef<AdminTeam>[]>(
    () => [
      {
        accessorKey: "management_label",
        header: ({ column }) => (
          <SortableHeader column={column}>팀</SortableHeader>
        ),
        cell: ({ row }) => (
          <>
            <p>{row.original.management_label}</p>
            <p>
              {COMPETITION_TYPE_LABELS[row.original.competition_type]} ·{" "}
              {row.original.leader_name} · {row.original.member_count}명
            </p>
          </>
        ),
      },
      {
        id: "evaluator_count",
        accessorFn: (team) =>
          summaryByTeam.get(team.hackathon_team_id)?.evaluator_count ?? 0,
        header: ({ column }) => (
          <SortableHeader column={column}>평가자</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">
            {summaryByTeam.get(row.original.hackathon_team_id)
              ?.evaluator_count ?? 0}
            명
          </div>
        ),
      },
      {
        id: "average_total_score",
        accessorFn: (team) =>
          summaryByTeam.get(team.hackathon_team_id)?.average_total_score ?? -1,
        header: ({ column }) => (
          <SortableHeader column={column}>평균점수</SortableHeader>
        ),
        cell: ({ row }) => {
          const summary = summaryByTeam.get(row.original.hackathon_team_id);
          return (
            <div className="text-center">
              {summary ? formatScore(summary.average_total_score) : "-"}
            </div>
          );
        },
      },
      {
        id: "sum_total_score",
        accessorFn: (team) =>
          summaryByTeam.get(team.hackathon_team_id)?.sum_total_score ?? -1,
        header: ({ column }) => (
          <SortableHeader column={column}>합계</SortableHeader>
        ),
        cell: ({ row }) => {
          const summary = summaryByTeam.get(row.original.hackathon_team_id);
          return (
            <div className="text-center">
              {summary ? formatScore(summary.sum_total_score) : "-"}
            </div>
          );
        },
      },
    ],
    [summaryByTeam],
  );

  return (
    <DataTable
      columns={columns}
      data={teams}
      getRowId={(team) => String(team.hackathon_team_id)}
      emptyMessage={
        <EmptyState
          title="등록된 팀이 없습니다."
          className="py-10"
          textClassName="text-muted-foreground"
        />
      }
      renderRowActions={(team) => (
        <DropdownMenuItem onClick={() => onScore(team)}>
          점수 입력
        </DropdownMenuItem>
      )}
    />
  );
}

export function AwardsTab({
  awards,
  teams,
  onCreate,
  onEdit,
  onDelete,
}: {
  awards: Award[];
  teams: AdminTeam[];
  onCreate: () => void;
  onEdit: (award: Award) => void;
  onDelete: (award: Award) => void;
}) {
  const columns = useMemo<ColumnDef<Award>[]>(() => {
    const teamById = new Map(
      teams.map((team) => [team.hackathon_team_id, team]),
    );
    const teamName = (award: Award) =>
      teamById.get(award.hackathon_team_id)?.management_label ||
      award.team_name ||
      `팀 ${award.hackathon_team_id}`;
    const teamType = (award: Award) => {
      const type = teamById.get(award.hackathon_team_id)?.competition_type;
      return type ? COMPETITION_TYPE_LABELS[type] : "-";
    };

    return [
      {
        accessorKey: "award_name",
        header: ({ column }) => (
          <SortableHeader column={column}>수상명</SortableHeader>
        ),
        cell: ({ row }) => <p>{row.original.award_name}</p>,
      },
      {
        accessorKey: "award_rank",
        header: ({ column }) => (
          <SortableHeader column={column}>순위</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">
            {typeof row.original.award_rank === "number"
              ? `${row.original.award_rank}위`
              : "-"}
          </div>
        ),
      },
      {
        id: "team_name",
        accessorFn: teamName,
        header: ({ column }) => (
          <SortableHeader column={column}>수상 팀</SortableHeader>
        ),
        cell: ({ row }) => teamName(row.original),
      },
      {
        id: "competition_type",
        accessorFn: teamType,
        header: ({ column }) => (
          <SortableHeader column={column}>대회 유형</SortableHeader>
        ),
        cell: ({ row }) => (
          <div className="text-center">{teamType(row.original)}</div>
        ),
      },
    ];
  }, [teams]);

  return (
    <>
      <DataTable
        columns={columns}
        data={awards}
        getRowId={(award) => String(award.award_id)}
        emptyMessage={
          <EmptyState
            title="등록된 수상 내역이 없습니다."
            className="py-10"
            textClassName="text-muted-foreground"
          />
        }
        renderRowActions={(award) => (
          <>
            <DropdownMenuItem onClick={() => onEdit(award)}>
              수정
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => onDelete(award)}
            >
              삭제
            </DropdownMenuItem>
          </>
        )}
      />
      <div className="flex justify-end">
        <Button onClick={onCreate}>
          <Plus className="mr-2 h-4 w-4" />
          수상 등록
        </Button>
      </div>
    </>
  );
}
