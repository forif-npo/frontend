import { describe, expect, it } from "@jest/globals";
import type { AdminTeam } from "@core/types/hackathon";
import { createEmptyDraft, createEmptyRow } from "../schema";
import { withCurrentTeamNames } from "../team-names";

describe("withCurrentTeamNames", () => {
  it("updates linked teams while preserving manually entered names", () => {
    const draft = createEmptyDraft(10, "가상 대회");
    draft.results = [
      createEmptyRow("HACKATHON", 0, { hackathonTeamId: 1, teamName: "가스터디" }),
      createEmptyRow("IDEATHON", 1, { teamName: "직접 입력" }),
    ];
    const teams = [{ hackathon_team_id: 1, name: "우리짱조", management_label: "가스터디" }] as AdminTeam[];
    const updated = withCurrentTeamNames(draft, teams);
    expect(updated.results.map((row) => row.teamName)).toEqual(["우리짱조(가스터디)", "직접 입력"]);
    expect(draft.results[0].teamName).toBe("가스터디");
  });
});
