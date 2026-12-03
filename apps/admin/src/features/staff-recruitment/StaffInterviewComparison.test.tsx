/** @jest-environment jsdom */
import { render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import type { StaffInterviewSheet } from "@core/types/staff-recruitment";

jest.mock("@core/utils/api-client", () => ({
  handleApiError: jest.fn(async () => "권한이 없습니다."),
}));
jest.mock("./api", () => ({ getStaffInterviewerRecords: jest.fn() }));

import { getStaffInterviewerRecords } from "./api";
import { comparisonGroups, StaffInterviewComparison } from "./StaffInterviewComparison";

const sheet: StaffInterviewSheet = {
  application_id: 1,
  applicant_name: "지원자",
  status: "DONE",
  assigned_slot: null,
  slot_minutes: 30,
  common_questions: [{ question_id: 11, content: "지원 동기", answer: "내 답변" }],
  first_department: { department_id: 3, department_name: "기획", questions: [] },
  second_department: null,
  extra_questions: [{ extra_question_id: 21, content: "추가 질문", answer: null, can_edit: true }],
  passed_department: null,
  results_finalized: false,
};

const records = [
  {
    interviewer_id: 2099999999,
    interviewer_name: "가상 운영진 A",
    answers: [{ question_id: 11, answer: "A의 기록" }],
    extra_answers: [],
  },
  {
    interviewer_id: 2099999998,
    interviewer_name: "가상 운영진 B",
    answers: [{ question_id: 11, answer: "B의 기록" }],
    extra_answers: [{ extra_question_id: 21, answer: "B의 기타 기록" }],
  },
];

describe("StaffInterviewComparison", () => {
  it("shows each interviewer's answer under the same question", async () => {
    jest.mocked(getStaffInterviewerRecords).mockResolvedValueOnce(records);

    render(<StaffInterviewComparison recruitmentId={2} sheet={sheet} />);

    const common = within(await screen.findByRole("region", { name: "공통 질문 비교" }));
    expect(common.getByText("A의 기록")).not.toBeNull();
    expect(common.getByText("B의 기록")).not.toBeNull();
    const extra = within(screen.getByRole("region", { name: "기타 질문 비교" }));
    expect(extra.getByText("가상 운영진 A").nextSibling?.textContent).toBe("작성하지 않음");
    expect(extra.getByText("가상 운영진 B").nextSibling?.textContent).toBe("B의 기타 기록");
  });

  it("reads again when the sheet changes after saving", async () => {
    jest.mocked(getStaffInterviewerRecords).mockReset();
    jest.mocked(getStaffInterviewerRecords).mockResolvedValue(records);

    const { rerender } = render(<StaffInterviewComparison recruitmentId={2} sheet={sheet} />);
    await screen.findByText("A의 기록");
    rerender(<StaffInterviewComparison recruitmentId={2} sheet={{ ...sheet }} />);

    await screen.findByText("A의 기록");
    expect(getStaffInterviewerRecords).toHaveBeenCalledTimes(2);
  });

  it("clears comparison answers and reports revoked president access", async () => {
    jest.mocked(getStaffInterviewerRecords).mockReset();
    jest.mocked(getStaffInterviewerRecords).mockResolvedValueOnce(records);
    jest.mocked(getStaffInterviewerRecords).mockRejectedValueOnce(
      Object.assign(new Error("forbidden"), { response: { status: 403 } }),
    );
    const onPresidentAccessDenied = jest.fn();
    const { rerender } = render(
      <StaffInterviewComparison
        recruitmentId={2}
        sheet={sheet}
        onPresidentAccessDenied={onPresidentAccessDenied}
      />,
    );
    expect(await screen.findByText("A의 기록")).not.toBeNull();

    rerender(
      <StaffInterviewComparison
        recruitmentId={2}
        sheet={{ ...sheet }}
        onPresidentAccessDenied={onPresidentAccessDenied}
      />,
    );

    expect(await screen.findByRole("alert")).not.toBeNull();
    expect(screen.queryByText("A의 기록")).toBeNull();
    await waitFor(() => expect(onPresidentAccessDenied).toHaveBeenCalledTimes(1));
  });

  it("shows empty and error states", async () => {
    jest.mocked(getStaffInterviewerRecords).mockReset();
    jest.mocked(getStaffInterviewerRecords).mockResolvedValueOnce([]);
    const { unmount } = render(<StaffInterviewComparison recruitmentId={2} sheet={sheet} />);
    expect(await screen.findByText("아직 적힌 답변이 없습니다.")).not.toBeNull();
    unmount();

    jest.mocked(getStaffInterviewerRecords).mockRejectedValueOnce(new Error("403"));
    render(<StaffInterviewComparison recruitmentId={2} sheet={sheet} />);
    expect((await screen.findByRole("alert")).textContent).toBe("권한이 없습니다.");
  });

  it("drops question groups without questions", () => {
    expect(comparisonGroups(sheet).map((group) => group.title)).toEqual(["공통 질문", "기타 질문"]);
  });
});
