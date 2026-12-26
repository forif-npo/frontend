/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import type { Participant, ParticipantStudyRole } from "@core/types/hackathon";
import { TeamManagementTab } from "./team-management-tab";

function participant(
  id: number,
  name: string,
  studyName: string,
  role: ParticipantStudyRole,
): Participant {
  return {
    participant_id: id,
    hackathon_id: 1,
    user_id: id,
    user_name: name,
    status: "REGISTERED",
    competition_type: "HACKATHON",
    independent_team: false,
    registered_at: "2026-01-01T00:00:00.000Z",
    studies: [
      {
        study_id: studyName === "가스터디" ? 1 : 2,
        study_name: studyName,
        role,
      },
    ],
  };
}

describe("TeamManagementTab participant order", () => {
  it("각 스터디에서 멘토를 먼저 보여주고 나머지 기존 순서를 유지한다", () => {
    render(
      <TeamManagementTab
        teams={[]}
        participants={[
          participant(1, "다라", "가스터디", "MENTEE"),
          participant(2, "마마", "나스터디", "MENTEE"),
          participant(3, "하나", "가스터디", "MENTOR"),
          participant(4, "가나", "가스터디", "MENTEE"),
          participant(5, "아아", "나스터디", "MENTOR"),
          participant(6, "사사", "가스터디", "MENTOR"),
        ]}
        editable
        onCreate={jest.fn(async () => {})}
        onRename={jest.fn(async () => {})}
        onSetMembers={jest.fn(async () => {})}
        onConfirm={jest.fn(async () => {})}
        onDelete={jest.fn(async () => {})}
      />,
    );

    const groups = screen.getAllByRole("list");
    expect(
      groups.map((group) =>
        within(group)
          .getAllByRole("listitem")
          .map((item) => item.textContent?.split(" (")[0]),
      ),
    ).toEqual([
      ["하나", "사사", "다라", "가나"],
      ["아아", "마마"],
    ]);

    fireEvent.click(screen.getByRole("button", { name: "팀 생성" }));
    const dialog = screen.getByRole("dialog", { name: "팀 생성" });
    const candidateNames = within(dialog)
      .getAllByRole("checkbox")
      .map(
        (checkbox) => checkbox.closest("label")?.textContent?.split(" (")[0],
      );
    expect(candidateNames).toEqual([
      "사사",
      "하나",
      "가나",
      "다라",
      "아아",
      "마마",
    ]);
  });
});
