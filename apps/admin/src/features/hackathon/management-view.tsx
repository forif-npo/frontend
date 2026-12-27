"use client";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/Toast";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ResultsEditor } from "@/features/hackathon-results/components/results-editor";
import { handleApiError } from "@core/utils/api-client";
import type { AdminTeam, Award, AwardRequest, Criterion, CriterionRequest, EvaluationScore, EvaluationSummary, Hackathon, Participant } from "@core/types/hackathon";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createAward, createCriterion, createManagedTeam, deleteAward, deleteCriterion, deleteTeam, fetchCriteria, fetchHackathonsBySemester, setManagedTeamMembers, submitTeamEvaluation, updateAward, updateCriterion, updateManagedTeamLabel, updateTeamConfirmation } from "./api";
import { AwardDialog, ConfirmDeleteDialog, CriterionDialog, ScoringDialog } from "./management/dialogs";
import { AwardsTab, CriteriaTab, EvaluationTab, ParticipantsTab } from "./management/tabs";
import { TeamManagementTab } from "./team-management-tab";
import { SubmissionsTab } from "./submissions-tab";
import { EMPTY_AWARD, EMPTY_CRITERION, type AwardForm, type CriterionForm } from "./management/types";
import { formatTeamDisplayName } from "./team-display-name";

interface ManagementViewProps {
  hackathon: Hackathon;
  criteria: Criterion[];
  summary: EvaluationSummary[];
  teams: AdminTeam[];
  awards: Award[];
  participants: Participant[];
}

export function ManagementView({
  hackathon,
  criteria,
  summary,
  teams,
  awards,
  participants,
}: ManagementViewProps) {
  const router = useRouter();
  const hackathonId = hackathon.hackathon_id;

  const summaryByTeam = new Map(summary.map((s) => [s.team_id, s]));

  // ── 평가 기준 ──
  const [criterionOpen, setCriterionOpen] = useState(false);
  const [editingCriterion, setEditingCriterion] = useState<Criterion | null>(
    null,
  );
  const [criterionForm, setCriterionForm] = useState<CriterionForm>({
    ...EMPTY_CRITERION,
  });
  const [criterionError, setCriterionError] = useState<string | null>(null);
  const [criterionDeleteTarget, setCriterionDeleteTarget] =
    useState<Criterion | null>(null);

  // ── 심사 ──
  const [scoringTeam, setScoringTeam] = useState<AdminTeam | null>(null);
  const [scores, setScores] = useState<Record<number, string>>({});
  const [scoringError, setScoringError] = useState<string | null>(null);

  // ── 수상 ──
  const [awardOpen, setAwardOpen] = useState(false);
  const [editingAward, setEditingAward] = useState<Award | null>(null);
  const [awardForm, setAwardForm] = useState<AwardForm>({ ...EMPTY_AWARD });
  const [awardError, setAwardError] = useState<string | null>(null);
  const [awardDeleteTarget, setAwardDeleteTarget] = useState<Award | null>(
    null,
  );

  // ── 팀 ──

  const [submitting, setSubmitting] = useState(false);

  const scoringCriteria = scoringTeam
    ? criteria.filter(
        (criterion) =>
          criterion.competition_type === scoringTeam.competition_type,
      )
    : [];

  /* ── 평가 기준 핸들러 ── */
  const openCreateCriterion = () => {
    setCriterionError(null);
    setEditingCriterion(null);
    setCriterionForm({
      ...EMPTY_CRITERION,
      display_order: String(
        criteria.filter(
          (item) => item.competition_type === EMPTY_CRITERION.competition_type,
        ).length + 1,
      ),
    });
    setCriterionOpen(true);
  };

  const openEditCriterion = (criterion: Criterion) => {
    setCriterionError(null);
    setEditingCriterion(criterion);
    setCriterionForm({
      competition_type: criterion.competition_type,
      name: criterion.name ?? "",
      description: criterion.description ?? "",
      max_score: String(criterion.max_score ?? ""),
      weight: String(criterion.weight ?? ""),
      display_order: String(criterion.display_order ?? ""),
    });
    setCriterionOpen(true);
  };

  const submitCriterion = async () => {
    const displayOrder = Number(criterionForm.display_order);
    const maxScore = Number(criterionForm.max_score);
    const weight = Number(criterionForm.weight);
    if (!criterionForm.name.trim()) {
      setCriterionError("평가 기준명을 입력해주세요.");
      return;
    }
    if (
      criterionForm.max_score &&
      (!Number.isInteger(maxScore) || maxScore < 1)
    ) {
      setCriterionError("만점은 1 이상의 정수로 입력해주세요.");
      return;
    }
    if (criterionForm.weight && (!Number.isFinite(weight) || weight < 0)) {
      setCriterionError("배점은 0 이상의 숫자로 입력해주세요.");
      return;
    }
    if (!Number.isInteger(displayOrder) || displayOrder < 1) {
      setCriterionError("표시 순서는 1 이상의 정수로 입력해주세요.");
      return;
    }

    const body: CriterionRequest = {
      competition_type: criterionForm.competition_type,
      name: criterionForm.name.trim(),
      description: criterionForm.description.trim() || undefined,
      max_score: criterionForm.max_score ? maxScore : undefined,
      weight: criterionForm.weight ? weight : undefined,
      display_order: displayOrder,
    };

    try {
      setSubmitting(true);
      if (editingCriterion) {
        await updateCriterion(hackathonId, editingCriterion.criterion_id, body);
      } else {
        await createCriterion(hackathonId, body);
      }
      setCriterionOpen(false);
      toast.success(
        editingCriterion
          ? "평가 기준을 수정했습니다."
          : "평가 기준을 추가했습니다.",
      );
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const importPreviousSemesterCriteria = async () => {
    const previousYear =
      hackathon.held_semester === 1
        ? hackathon.held_year - 1
        : hackathon.held_year;
    const previousSemester = hackathon.held_semester === 1 ? 2 : 1;
    let importedCount = 0;
    // 처리 중 버튼이 비활성화되어 포커스를 잃으므로 오류 위치 기준을 미리 잡아 둔다.
    const anchor = document.activeElement;

    try {
      setSubmitting(true);
      const previousHackathons = await fetchHackathonsBySemester(
        previousYear,
        previousSemester,
      );
      const previousHackathon = previousHackathons[0];
      if (!previousHackathon) {
        toast.inlineError("직전 학기 대회를 찾을 수 없습니다.", { anchor });
        return;
      }

      const previousCriteria = await fetchCriteria(
        previousHackathon.hackathon_id,
      );
      if (previousCriteria.length === 0) {
        toast.inlineError("직전 학기에 등록된 평가 기준이 없습니다.", {
          anchor,
        });
        return;
      }

      const existingKeys = new Set(
        criteria.map(
          (criterion) => `${criterion.competition_type}:${criterion.name}`,
        ),
      );
      const nextOrder = {
        HACKATHON: Math.max(
          0,
          ...criteria
            .filter((item) => item.competition_type === "HACKATHON")
            .map((item) => item.display_order),
        ),
        IDEATHON: Math.max(
          0,
          ...criteria
            .filter((item) => item.competition_type === "IDEATHON")
            .map((item) => item.display_order),
        ),
      };

      for (const criterion of previousCriteria) {
        const key = `${criterion.competition_type}:${criterion.name}`;
        if (existingKeys.has(key)) continue;

        nextOrder[criterion.competition_type] += 1;
        await createCriterion(hackathonId, {
          competition_type: criterion.competition_type,
          name: criterion.name,
          description: criterion.description,
          max_score: criterion.max_score,
          weight: criterion.weight,
          display_order: nextOrder[criterion.competition_type],
        });
        existingKeys.add(key);
        importedCount += 1;
      }

      if (importedCount === 0) {
        toast.inlineError("불러올 새 평가 기준이 없습니다.", { anchor });
        return;
      }

      router.refresh();
      toast.success(`${importedCount}개 평가 기준을 불러왔습니다.`);
    } catch (error) {
      if (importedCount > 0) router.refresh();
      toast.inlineError(await handleApiError(error), { anchor });
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDeleteCriterion = async () => {
    if (!criterionDeleteTarget) return;
    try {
      setSubmitting(true);
      await deleteCriterion(hackathonId, criterionDeleteTarget.criterion_id);
      setCriterionDeleteTarget(null);
      toast.success("평가 기준을 삭제했습니다.");
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  /* ── 심사 핸들러 ── */
  const openScoring = (team: AdminTeam) => {
    setScoringError(null);
    setScoringTeam(team);
    const teamCriteria = criteria.filter(
      (criterion) => criterion.competition_type === team.competition_type,
    );
    setScores(
      Object.fromEntries(
        teamCriteria.map((c) => [c.criterion_id, ""]),
      ) as Record<number, string>,
    );
  };

  const submitScoring = async () => {
    if (!scoringTeam) return;
    if (scoringCriteria.length === 0) {
      return;
    }

    const evaluationScores: EvaluationScore[] = [];
    for (const criterion of scoringCriteria) {
      const raw = scores[criterion.criterion_id];
      const value = Number(raw);
      if (raw === "" || Number.isNaN(value)) {
        setScoringError(`'${criterion.name}' 점수를 입력해주세요.`);
        return;
      }
      if (
        !Number.isInteger(value) ||
        value < 1 ||
        value > criterion.max_score
      ) {
        setScoringError(
          `'${criterion.name}' 점수는 1~${criterion.max_score} 사이의 정수여야 합니다.`,
        );
        return;
      }
      evaluationScores.push({
        criterion_id: criterion.criterion_id,
        score: value,
      });
    }

    try {
      setSubmitting(true);
      await submitTeamEvaluation(
        hackathonId,
        scoringTeam.hackathon_team_id,
        evaluationScores,
      );
      setScoringTeam(null);
      toast.success(`${formatTeamDisplayName(scoringTeam)} 심사 점수를 제출했습니다.`);
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  /* ── 수상 핸들러 ── */
  const openCreateAward = () => {
    setAwardError(null);
    setEditingAward(null);
    setAwardForm({ ...EMPTY_AWARD });
    setAwardOpen(true);
  };

  const openEditAward = (award: Award) => {
    setAwardError(null);
    setEditingAward(award);
    setAwardForm({
      hackathon_team_id: String(award.hackathon_team_id),
      award_name: award.award_name ?? "",
      award_rank:
        typeof award.award_rank === "number" ? String(award.award_rank) : "",
    });
    setAwardOpen(true);
  };

  const submitAward = async () => {
    const teamId = Number(awardForm.hackathon_team_id);
    const awardName = awardForm.award_name.trim();
    if (!teamId) {
      setAwardError("수상 팀을 선택해주세요.");
      return;
    }
    if (!awardName) {
      setAwardError("수상명을 입력해주세요.");
      return;
    }
    const awardRank = Number(awardForm.award_rank);
    if (
      awardForm.award_rank &&
      (!Number.isInteger(awardRank) || awardRank < 1)
    ) {
      setAwardError("순위는 1 이상의 정수로 입력해주세요.");
      return;
    }

    const body: AwardRequest = {
      hackathon_team_id: teamId,
      award_name: awardName,
      award_rank: awardForm.award_rank ? awardRank : undefined,
    };

    try {
      setSubmitting(true);
      if (editingAward) {
        await updateAward(hackathonId, editingAward.award_id, body);
      } else {
        await createAward(hackathonId, body);
      }
      setAwardOpen(false);
      toast.success(
        editingAward
          ? "수상 내역을 수정했습니다."
          : "수상 내역을 등록했습니다.",
      );
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDeleteAward = async () => {
    if (!awardDeleteTarget) return;
    try {
      setSubmitting(true);
      await deleteAward(hackathonId, awardDeleteTarget.award_id);
      setAwardDeleteTarget(null);
      toast.success("수상 내역을 삭제했습니다.");
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const runTeamOperation = async (
    action: () => Promise<unknown>,
    message: string,
  ) => {
    try {
      await action();
      toast.success(message);
      router.refresh();
    } catch (error) {
      toast.inlineError(await handleApiError(error));
      throw error;
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 md:p-8">
      <PageHeader
        title={hackathon.title || `${hackathon.event_round}회 해커톤`}
        description={`${hackathon.held_year}학년 ${hackathon.held_semester}학기 해커톤의 평가 기준, 심사, 수상을 관리합니다.`}
        leadingAction={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label="해커톤 목록으로 돌아가기"
            onClick={() => router.push("/hackathon")}
          >
            <ArrowLeft className="size-5" />
          </Button>
        }
      />

      <Tabs defaultValue="participants" className="w-full">
        <TabsList>
          <TabsTrigger value="participants">참가자</TabsTrigger>
          <TabsTrigger value="teams">팀</TabsTrigger>
          <TabsTrigger value="submissions">제출물</TabsTrigger>
          <TabsTrigger value="criteria">평가 기준</TabsTrigger>
          <TabsTrigger value="evaluation">심사 및 집계</TabsTrigger>
          <TabsTrigger value="awards">수상</TabsTrigger>
          <TabsTrigger value="results">결과 발표</TabsTrigger>
        </TabsList>

        <TabsContent value="participants" className="space-y-4 pt-4">
          <ParticipantsTab participants={participants} teams={teams} />
        </TabsContent>

        <TabsContent value="teams" className="space-y-4 pt-4">
          <TeamManagementTab
            teams={teams}
            participants={participants}
            editable={
              hackathon.status !== "ENDED" &&
              Date.now() < new Date(hackathon.starts_at).getTime()
            }
            onCreate={(label, competitionType, userIds, leaderId) =>
              runTeamOperation(
                () =>
                  createManagedTeam(hackathonId, {
                    management_label: label,
                    competition_type: competitionType,
                    user_ids: userIds,
                    leader_id: leaderId,
                  }),
                "팀과 팀원을 만들었습니다.",
              )
            }
            onRename={(teamId, label) =>
              runTeamOperation(
                () => updateManagedTeamLabel(hackathonId, teamId, label),
                "팀 이름을 수정했습니다.",
              )
            }
            onSetMembers={(teamId, userIds, leaderId) =>
              runTeamOperation(
                () =>
                  setManagedTeamMembers(hackathonId, teamId, {
                    user_ids: userIds,
                    leader_id: leaderId,
                  }),
                "팀원을 편성했습니다.",
              )
            }
            onConfirm={(teamId, confirmed) =>
              runTeamOperation(
                () => updateTeamConfirmation(hackathonId, teamId, confirmed),
                confirmed ? "팀을 확정했습니다." : "팀 확정을 취소했습니다.",
              )
            }
            onDelete={(teamId) =>
              runTeamOperation(
                () => deleteTeam(hackathonId, teamId),
                "팀을 삭제했습니다.",
              )
            }
          />
        </TabsContent>

        <TabsContent value="submissions" className="space-y-4 pt-4">
          <SubmissionsTab hackathonId={hackathonId} teams={teams} />
        </TabsContent>

        <TabsContent value="criteria" className="space-y-4 pt-4">
          <CriteriaTab
            criteria={criteria}
            onCreate={openCreateCriterion}
            onImportPreviousSemester={() =>
              void importPreviousSemesterCriteria()
            }
            importing={submitting}
            onEdit={openEditCriterion}
            onDelete={setCriterionDeleteTarget}
          />
        </TabsContent>

        <TabsContent value="evaluation" className="space-y-4 pt-4">
          <EvaluationTab
            teams={teams}
            summaryByTeam={summaryByTeam}
            onScore={openScoring}
          />
        </TabsContent>

        <TabsContent value="awards" className="space-y-4 pt-4">
          <AwardsTab
            awards={awards}
            teams={teams}
            onCreate={openCreateAward}
            onEdit={openEditAward}
            onDelete={setAwardDeleteTarget}
          />
        </TabsContent>

        <TabsContent value="results" className="space-y-4 pt-4">
          <ResultsEditor
            hackathonId={hackathonId}
            eventTitle={hackathon.title || `${hackathon.event_round}회 해커톤`}
            teams={teams}
          />
        </TabsContent>
      </Tabs>

      <CriterionDialog
        open={criterionOpen}
        onOpenChange={setCriterionOpen}
        isEdit={editingCriterion !== null}
        criteria={criteria}
        form={criterionForm}
        setForm={(value) => {
          setCriterionError(null);
          setCriterionForm(value);
        }}
        submitting={submitting}
        error={criterionError}
        onSubmit={() => void submitCriterion()}
      />

      <ConfirmDeleteDialog
        open={criterionDeleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCriterionDeleteTarget(null);
        }}
        title="평가 기준 삭제"
        description={
          <>&apos;{criterionDeleteTarget?.name}&apos; 기준을 삭제합니다.</>
        }
        submitting={submitting}
        onConfirm={() => void confirmDeleteCriterion()}
      />

      <ScoringDialog
        team={scoringTeam}
        criteria={scoringCriteria}
        scores={scores}
        setScores={(value) => {
          setScoringError(null);
          setScores(value);
        }}
        submitting={submitting}
        error={scoringError}
        onClose={() => setScoringTeam(null)}
        onSubmit={() => void submitScoring()}
      />

      <AwardDialog
        open={awardOpen}
        onOpenChange={setAwardOpen}
        isEdit={editingAward !== null}
        form={awardForm}
        setForm={(value) => {
          setAwardError(null);
          setAwardForm(value);
        }}
        teams={teams}
        submitting={submitting}
        error={awardError}
        onSubmit={() => void submitAward()}
      />

      <ConfirmDeleteDialog
        open={awardDeleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setAwardDeleteTarget(null);
        }}
        title="수상 삭제"
        description={
          <>
            &apos;{awardDeleteTarget?.award_name}&apos; 수상 내역을 삭제합니다.
          </>
        }
        submitting={submitting}
        onConfirm={() => void confirmDeleteAward()}
      />
    </div>
  );
}
