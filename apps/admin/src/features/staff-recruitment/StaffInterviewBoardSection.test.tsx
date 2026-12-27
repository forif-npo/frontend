/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { StaffApplicationDetail, StaffInterviewSheet } from "@core/types/staff-recruitment";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@core/utils/api-client", () => ({ handleApiError: jest.fn() }));
jest.mock("@/components/ui/Toast", () => ({ toast: { success: jest.fn(), inlineError: jest.fn() } }));
jest.mock("@/components/ui/ConfirmDialog", () => ({ confirmDialog: jest.fn() }));
jest.mock("./PassDepartmentDialog", () => ({
  usePassDepartmentPicker: () => ({ pick: jest.fn(), dialog: null }),
}));
jest.mock("./StaffApplicationAnswerList", () => ({ StaffApplicationAnswerList: () => null }));
jest.mock("./StaffApplicantInfoTable", () => ({ StaffApplicantInfoTable: () => null }));
jest.mock("./api", () => ({
  getStaffInterviewBoard: jest.fn(),
  getStaffInterviewSheet: jest.fn(),
  getStaffApplicationDetail: jest.fn(),
}));

import { getStaffApplicationDetail, getStaffInterviewBoard, getStaffInterviewSheet } from "./api";
import { StaffInterviewBoardSection } from "./StaffInterviewBoardSection";

const sheet: StaffInterviewSheet = {
  application_id: 1,
  applicant_name: "지원자",
  status: "DONE",
  assigned_slot: null,
  slot_minutes: 30,
  common_questions: [{ question_id: 11, content: "지원 동기", answer: "내 답변" }],
  first_department: null,
  second_department: null,
  extra_questions: [
    { extra_question_id: 21, content: "내가 만든 질문", answer: null, can_edit: true },
    { extra_question_id: 22, content: "남이 만든 질문", answer: null, can_edit: false },
  ],
  passed_department: null,
  results_finalized: false,
};

function renderBoard(isPresidentTeam: boolean) {
  render(
    <StaffInterviewBoardSection
      recruitmentId={2}
      actYear={2026}
      actSemester={2}
      isPresidentTeam={isPresidentTeam}
      questionsVersion={0}
      requiredQuestionIds={new Set()}
    />,
  );
}

describe("StaffInterviewBoardSection", () => {
  beforeEach(() => {
    jest.mocked(getStaffInterviewBoard).mockResolvedValue({
      slot_minutes: 30,
      results_finalized: false,
      staff_registration_completed: false,
      cards: [
        {
          application_id: 1,
          applicant_name: "지원자",
          assigned_slot: null,
          first_department: "기획",
          second_department: null,
          status: "DONE",
          passed_department: null,
        },
      ],
    });
    jest.mocked(getStaffInterviewSheet).mockResolvedValue(sheet);
    jest.mocked(getStaffApplicationDetail).mockResolvedValue({} as StaffApplicationDetail);
  });

  it("lets a reviewer write only their own record", async () => {
    renderBoard(false);
    const card = await screen.findByRole("button", { name: "지원자 면접 기록 열기" });

    expect(screen.queryByRole("button", { name: "합격" })).toBeNull();
    expect(screen.queryByRole("button", { name: "면접 결과 확정" })).toBeNull();
    expect(screen.queryByRole("button", { name: "합격자 운영진 등록" })).toBeNull();
    expect(card.closest("article")?.getAttribute("draggable")).toBe("false");

    fireEvent.click(card);
    expect(await screen.findByRole("textbox", { name: "공통 질문 1번 답변" })).not.toBeNull();
    expect(screen.queryByRole("tab", { name: "면접관별 비교" })).toBeNull();
    expect(screen.queryByRole("button", { name: "불합격" })).toBeNull();
    expect(screen.getByRole("button", { name: "기타 질문 1번 작업 메뉴" })).not.toBeNull();
    expect(screen.queryByRole("button", { name: "기타 질문 2번 작업 메뉴" })).toBeNull();
  });

  it("keeps result controls for the president team and shows only own answers", async () => {
    renderBoard(true);
    const card = await screen.findByRole("button", { name: "지원자 면접 기록 열기" });

    expect(screen.getByRole("button", { name: "합격" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "면접 결과 확정" })).not.toBeNull();
    expect(card.closest("article")?.getAttribute("draggable")).toBe("true");

    fireEvent.click(card);
    expect(await screen.findByRole("textbox", { name: "공통 질문 1번 답변" })).not.toBeNull();
    expect(screen.queryByRole("tab", { name: "면접관별 비교" })).toBeNull();
    expect(screen.getByRole("button", { name: "불합격" })).not.toBeNull();
  });

  it("shows finalized interview records without editable answers or extra question actions", async () => {
    jest.mocked(getStaffInterviewBoard).mockResolvedValue({
      slot_minutes: 30,
      results_finalized: true,
      staff_registration_completed: false,
      cards: [
        {
          application_id: 1,
          applicant_name: "지원자",
          assigned_slot: null,
          first_department: "기획",
          second_department: null,
          status: "DONE",
          passed_department: null,
        },
      ],
    });
    jest.mocked(getStaffInterviewSheet).mockResolvedValue({ ...sheet, results_finalized: true });

    renderBoard(false);
    fireEvent.click(await screen.findByRole("button", { name: "지원자 면접 기록 열기" }));

    expect((await screen.findByRole("textbox", { name: "공통 질문 1번 답변" })).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("textbox", { name: "기타 질문 1번 답변" }).hasAttribute("disabled")).toBe(true);
    expect(screen.queryByRole("textbox", { name: "기타 질문 추가" })).toBeNull();
    expect(screen.queryByRole("button", { name: "기타 질문 1번 작업 메뉴" })).toBeNull();
  });
});
