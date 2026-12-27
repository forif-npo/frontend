"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@core/utils/api-client";
import type { AdminTeam, CompetitionType, SubmissionStatus } from "@core/types/hackathon";
import { useEffect, useState } from "react";
import { fetchSubmissionStatuses } from "./api";
import { COMPETITION_TYPE_LABELS, formatDate } from "./management/types";
import { toPresentationDownloadUrl } from "./utils";
import { formatTeamDisplayName } from "./team-display-name";

type Filter = "ALL" | CompetitionType;

function safeWebUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function presentationUrl(value?: string | null): string | null {
  const webUrl = safeWebUrl(value);
  if (webUrl?.includes("/api/v1/files/") || value?.startsWith("/api/v1/files/")) {
    return toPresentationDownloadUrl(webUrl ?? value);
  }
  return webUrl;
}

function SubmissionCard({ status, team }: { status: SubmissionStatus; team?: AdminTeam }) {
  const submission = status.submission;
  const type = team?.competition_type ?? submission?.competition_type;
  const fileUrl = presentationUrl(submission?.presentation_file);
  const githubUrl = safeWebUrl(submission?.github_url);
  const deployUrl = safeWebUrl(submission?.deploy_url);
  const imageUrl = safeWebUrl(submission?.image_url);

  return (
    <article className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold">{formatTeamDisplayName(team, status.team_name)}</h3>
          <p className="text-muted-foreground text-sm">
            {type ? COMPETITION_TYPE_LABELS[type] : "대회 유형 없음"} · 팀장 {status.leader_name || "-"} · {status.member_count}명
          </p>
        </div>
        <Badge variant="outline" className={status.submitted
          ? "border-border-success bg-success-5 text-text-success"
          : "border-border-gray bg-surface-gray-subtler text-text-subtle"}>
          {status.submitted ? "제출 완료" : "미제출"}
        </Badge>
      </div>
      {submission && (
        <div className="space-y-3 border-t pt-3">
          <div>
            <h4 className="font-medium">{submission.project_name}</h4>
            <p className="text-sm whitespace-pre-wrap break-words">{submission.summary}</p>
          </div>
          {submission.description && (
            <p className="text-sm whitespace-pre-wrap break-words">{submission.description}</p>
          )}
          {submission.tech_stacks?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {submission.tech_stacks.map((stack) => <Badge key={stack} variant="secondary">{stack}</Badge>)}
            </div>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {fileUrl && <a className="text-text-primary underline" href={fileUrl} target="_blank" rel="noreferrer">발표 자료</a>}
            {githubUrl && <a className="text-text-primary underline" href={githubUrl} target="_blank" rel="noreferrer">GitHub</a>}
            {deployUrl && <a className="text-text-primary underline" href={deployUrl} target="_blank" rel="noreferrer">배포 URL</a>}
            {imageUrl && <a className="text-text-primary underline" href={imageUrl} target="_blank" rel="noreferrer">이미지 URL</a>}
          </div>
          <p className="text-muted-foreground text-xs">최종 수정 {formatDate(submission.updated_at)}</p>
        </div>
      )}
    </article>
  );
}

export function SubmissionsTab({ hackathonId, teams }: { hackathonId: number; teams: AdminTeam[] }) {
  const [statuses, setStatuses] = useState<SubmissionStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<Filter>("ALL");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void fetchSubmissionStatuses(hackathonId)
      .then((data) => { if (active) setStatuses(data); })
      .catch(async (cause: unknown) => {
        const message = await handleApiError(cause);
        if (active) setError(message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [hackathonId, attempt]);

  const teamById = new Map(teams.map((team) => [team.hackathon_team_id, team]));
  const visible = statuses.filter((status) =>
    filter === "ALL" ||
    (teamById.get(status.hackathon_team_id)?.competition_type ?? status.submission?.competition_type) === filter,
  );
  const submitted = visible.filter((status) => status.submitted).length;

  return (
    <section className="space-y-4" aria-label="제출물">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">팀별 제출물</h2>
          {!loading && !error && <p className="text-muted-foreground text-sm">{visible.length}팀 중 {submitted}팀 제출 완료</p>}
        </div>
        <Select value={filter} onValueChange={(value) => setFilter(value as Filter)}>
          <SelectTrigger className="w-36" aria-label="대회 유형 필터"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체 대회</SelectItem>
            <SelectItem value="HACKATHON">해커톤</SelectItem>
            <SelectItem value="IDEATHON">아이디어톤</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {loading ? <p role="status" className="text-muted-foreground">제출물을 불러오는 중입니다.</p>
        : error ? (
          <div role="alert" className="space-y-2">
            <p className="text-text-danger">{error}</p>
            <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>다시 시도</Button>
          </div>
        ) : visible.length === 0 ? <p className="text-muted-foreground">표시할 팀이 없습니다.</p>
          : <div className="space-y-3">
            {visible.map((status) => (
              <SubmissionCard key={status.hackathon_team_id} status={status} team={teamById.get(status.hackathon_team_id)} />
            ))}
          </div>}
    </section>
  );
}
