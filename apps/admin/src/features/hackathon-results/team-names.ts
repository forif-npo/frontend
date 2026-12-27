import type { AdminTeam } from "@core/types/hackathon";
import { formatTeamDisplayName } from "@/features/hackathon/team-display-name";
import type { HackathonResultDraft } from "./types";

export function withCurrentTeamNames(
  draft: HackathonResultDraft,
  teams: AdminTeam[],
): HackathonResultDraft {
  const byId = new Map(teams.map((team) => [team.hackathon_team_id, team]));
  return {
    ...draft,
    results: draft.results.map((result) => {
      const team = result.hackathonTeamId === null ? undefined : byId.get(result.hackathonTeamId);
      return team ? { ...result, teamName: formatTeamDisplayName(team) } : result;
    }),
  };
}
