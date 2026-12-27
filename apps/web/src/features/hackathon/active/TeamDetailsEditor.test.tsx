/** @jest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import type { Team, UpdateTeamDetailsRequest } from "@core/types/hackathon";
import { TeamDetailsEditor } from "./TeamDetailsEditor";

jest.mock("@core/utils/api-client", () => ({
  handleApiError: jest.fn<() => Promise<string>>().mockResolvedValue("저장하지 못했습니다."),
}));

const team: Team = {
  hackathon_team_id: 1,
  hackathon_id: 1,
  name: "팀 1",
  competition_type: "HACKATHON",
  leader_id: 1,
  leader_name: "팀장",
  member_count: 1,
  status: "CONFIRMED",
  members: [],
};

describe("TeamDetailsEditor", () => {
  it("편집 권한이 없으면 등록 버튼을 표시하지 않는다", () => {
    render(<TeamDetailsEditor team={team} editable={false} onSave={async () => {}} />);
    expect(screen.queryByRole("button", { name: "팀 정보 등록" })).toBeNull();
  });

  it("팀 이름, 주제, 소개를 함께 저장한다", async () => {
    const onSave = jest.fn<(details: UpdateTeamDetailsRequest) => Promise<void>>().mockResolvedValue(undefined);
    render(<TeamDetailsEditor team={team} editable onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "팀 정보 등록" }));
    fireEvent.change(screen.getByLabelText(/팀 이름/), { target: { value: " 새 팀명 " } });
    fireEvent.change(screen.getByLabelText(/주제/), { target: { value: " 새 주제 " } });
    fireEvent.change(screen.getByLabelText(/소개/), { target: { value: " 새 소개 " } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({
      name: "새 팀명", topic: "새 주제", description: "새 소개",
    }));
  });
});
