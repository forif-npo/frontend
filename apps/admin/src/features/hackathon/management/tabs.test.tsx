/** @jest-environment jsdom */
import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { AdminTeam, Participant } from "@core/types/hackathon";
import { AwardsTab, ParticipantsTab, TeamsTab } from "./tabs";

const participantForDisplay: Participant = {
  participant_id: 1,
  hackathon_id: 9901,
  user_id: 10000000,
  user_name: "테스트 사용자",
  status: "REGISTERED",
  competition_type: "HACKATHON",
  independent_team: false,
  registered_at: "2026-06-10T00:00:00.000Z",
  studies: [
    { study_id: 1, study_name: "자율스터디", role: "MENTEE" },
    { study_id: 2, study_name: "README.md", role: "MENTOR" },
  ],
};

const participantsForSorting: Participant[] = [
  {
    participant_id: 2,
    hackathon_id: 9901,
    user_id: 2,
    user_name: "나다라",
    status: "REGISTERED",
    competition_type: "HACKATHON",
    independent_team: false,
    registered_at: "2026-09-02T00:00:00.000Z",
    studies: [],
  },
  {
    participant_id: 3,
    hackathon_id: 9901,
    user_id: 1,
    user_name: "가나다",
    status: "REGISTERED",
    competition_type: "HACKATHON",
    independent_team: false,
    registered_at: "2026-09-01T00:00:00.000Z",
    studies: [],
  },
];

const participantsForStatusSorting: Participant[] = [
  {
    participant_id: 4,
    hackathon_id: 9901,
    user_id: 4,
    user_name: "취소 참가자",
    status: "CANCELED",
    competition_type: "HACKATHON",
    independent_team: false,
    registered_at: "2026-09-02T00:00:00.000Z",
    studies: [],
  },
  {
    participant_id: 5,
    hackathon_id: 9901,
    user_id: 5,
    user_name: "참가 참가자",
    status: "REGISTERED",
    competition_type: "HACKATHON",
    independent_team: false,
    registered_at: "2026-09-01T00:00:00.000Z",
    studies: [],
  },
];

describe("ParticipantsTab", () => {
  it("renders study names as standard text and marks mentors only", () => {
    render(<ParticipantsTab participants={[participantForDisplay]} />);

    expect(screen.getByText("자율스터디, README.md(멘토)")).not.toBeNull();
    expect(screen.queryByText("수강")).toBeNull();
    expect(screen.getByText("2026-06-10 00:00")).not.toBeNull();
  });

  it("sorts participants by the selected column", () => {
    render(<ParticipantsTab participants={participantsForSorting} />);

    fireEvent.click(screen.getByRole("button", { name: "이름" }));

    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows[1].textContent).toContain("가나다");
    expect(rows[2].textContent).toContain("나다라");
  });

  it("sorts participants by the displayed status label", () => {
    render(<ParticipantsTab participants={participantsForStatusSorting} />);

    fireEvent.click(screen.getByRole("button", { name: "상태" }));

    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows[1].textContent).toContain("참가 참가자");
    expect(rows[2].textContent).toContain("취소 참가자");
  });
});

const teams: AdminTeam[] = [
  {
    hackathon_team_id: 1,
    hackathon_id: 9901,
    name: "테스트 팀",
    management_label: "자율1팀",
    topic: "테스트 주제",
    competition_type: "HACKATHON",
    leader_id: 2,
    leader_name: "팀장 사용자",
    member_count: 3,
    status: "FORMING",
    members: [
      {
        user_id: 3,
        user_name: "나다라",
        role: "MEMBER",
        joined_at: "2026-01-01T00:00:00.000Z",
      },
      {
        user_id: 2,
        user_name: "팀장 사용자",
        role: "LEADER",
        joined_at: "2026-01-01T00:00:00.000Z",
      },
      {
        user_id: 1,
        user_name: "가나다",
        role: "MEMBER",
        joined_at: "2026-01-01T00:00:00.000Z",
      },
    ],
  },
];

const teamsForMemberSorting: AdminTeam[] = [
  ...teams,
  {
    hackathon_team_id: 2,
    hackathon_id: 9901,
    name: "두 번째 팀",
    management_label: "자율2팀",
    topic: "테스트 주제",
    competition_type: "HACKATHON",
    leader_id: 5,
    leader_name: "가나다 팀장",
    member_count: 2,
    status: "FORMING",
    members: [
      {
        user_id: 4,
        user_name: "하하하",
        role: "MEMBER",
        joined_at: "2026-01-01T00:00:00.000Z",
      },
      {
        user_id: 5,
        user_name: "가나다 팀장",
        role: "LEADER",
        joined_at: "2026-01-01T00:00:00.000Z",
      },
    ],
  },
];

describe("TeamsTab", () => {
  it("renders members in order and provides the standard row action menu", () => {
    render(<TeamsTab teams={teams} onDeleteTeam={() => undefined} />);

    expect(
      screen.getByText("팀장 사용자(팀장), 가나다, 나다라"),
    ).not.toBeNull();
    expect(
      screen.getByRole("button", { name: "행 액션 열기" }),
    ).not.toBeNull();
  });

  it("sorts teams by the displayed member order", () => {
    render(
      <TeamsTab teams={teamsForMemberSorting} onDeleteTeam={() => undefined} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "구성원" }));

    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows[1].textContent).toContain("자율2팀");
    expect(rows[2].textContent).toContain("자율1팀");
  });

  it("shows each team's competition type", () => {
    render(<TeamsTab teams={teams} onDeleteTeam={() => undefined} />);

    const row = within(screen.getByRole("table")).getAllByRole("row")[1];
    expect(row.textContent).toContain(
      teams[0].competition_type === "IDEATHON" ? "아이디어톤" : "해커톤",
    );
  });
});

describe("AwardsTab", () => {
  it("shows the awarded team's competition type from the team list", () => {
    render(
      <AwardsTab
        awards={[
          {
            award_id: 1,
            hackathon_id: 9901,
            hackathon_team_id: teams[0].hackathon_team_id,
            team_name: teams[0].management_label,
            award_name: "대상",
            award_rank: 1,
          },
        ]}
        teams={[{ ...teams[0], competition_type: "IDEATHON" }]}
        onCreate={() => undefined}
        onEdit={() => undefined}
        onDelete={() => undefined}
      />,
    );

    const row = within(screen.getByRole("table")).getAllByRole("row")[1];
    expect(row.textContent).toContain(teams[0].management_label);
    expect(row.textContent).toContain("아이디어톤");
  });
});
