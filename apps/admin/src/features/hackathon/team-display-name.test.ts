import { describe, expect, it } from "@jest/globals";
import { formatTeamDisplayName } from "./team-display-name";

describe("formatTeamDisplayName", () => {
  it("shows the participant name followed by the management label", () => {
    expect(formatTeamDisplayName({ name: " 우리짱조 ", management_label: "가스터디" }))
      .toBe("우리짱조(가스터디)");
  });

  it("avoids duplicate names and handles missing team data", () => {
    expect(formatTeamDisplayName({ name: "가스터디", management_label: "가스터디" })).toBe("가스터디");
    expect(formatTeamDisplayName(undefined, "기존 팀")).toBe("기존 팀");
    expect(formatTeamDisplayName({ name: "", management_label: "자율1팀" })).toBe("자율1팀");
  });
});
