/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { AdminTeam, SubmissionStatus } from "@core/types/hackathon";
import { fetchSubmissionStatuses } from "./api";
import { SubmissionsTab } from "./submissions-tab";

jest.mock("./api", () => ({ fetchSubmissionStatuses: jest.fn() }));
jest.mock("@core/utils/api-client", () => ({
  handleApiError: async (error: unknown) =>
    error instanceof Error ? error.message : "요청에 실패했습니다.",
}));

const team: AdminTeam = {
  hackathon_team_id: 1,
  hackathon_id: 10,
  name: "우리짱조",
  management_label: "자율1팀",
  competition_type: "IDEATHON",
  leader_id: 1,
  leader_name: "가상 팀장",
  member_count: 2,
  status: "CONFIRMED",
  members: [],
};

const statuses: SubmissionStatus[] = [{
  hackathon_team_id: 1,
  team_name: "팀 A",
  leader_id: 1,
  leader_name: "가상 팀장",
  member_count: 2,
  submitted: true,
  submission: {
    submission_id: 2,
    hackathon_id: 10,
    team_id: 1,
    team_name: "팀 A",
    competition_type: "IDEATHON",
    project_name: "가상 프로젝트",
    summary: "한 줄 소개",
    description: "상세 설명",
    presentation_file: "/api/v1/files/example.pptx",
    github_url: "javascript:alert(1)",
    tech_stacks: [],
    created_at: "2026-01-01T00:00:00",
    updated_at: "2026-01-01T00:00:00",
  },
}];

describe("SubmissionsTab", () => {
  beforeEach(() => { jest.mocked(fetchSubmissionStatuses).mockReset(); });

  it("shows team submission details and the presentation link", async () => {
    jest.mocked(fetchSubmissionStatuses).mockResolvedValue(statuses);
    render(<SubmissionsTab hackathonId={10} teams={[team]} />);
    expect(await screen.findByRole("heading", { name: "우리짱조(자율1팀)" })).toBeTruthy();
    expect(screen.getByText("상세 설명")).toBeTruthy();
    expect(screen.getByRole("link", { name: "발표 자료" }).getAttribute("href"))
      .toContain("download=true");
    expect(screen.queryByRole("link", { name: "GitHub" })).toBeNull();
    expect(screen.getByText("아이디어톤 · 팀장 가상 팀장 · 2명")).toBeTruthy();
  });

  it("allows retry after a failed request", async () => {
    jest.mocked(fetchSubmissionStatuses)
      .mockRejectedValueOnce(new Error("조회 실패"))
      .mockResolvedValueOnce([]);
    render(<SubmissionsTab hackathonId={10} teams={[]} />);
    fireEvent.click(await screen.findByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText("표시할 팀이 없습니다.")).toBeTruthy();
  });
});
