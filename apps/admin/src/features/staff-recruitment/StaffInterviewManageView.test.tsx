/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { AdminStaffRecruitmentRound, StaffInterviewSheet } from "@core/types/staff-recruitment";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/components/page-header", () => ({ PageHeader: () => null }));
jest.mock("@core/utils/api-client", () => ({ handleApiError: jest.fn() }));
jest.mock("@/components/ui/Toast", () => ({ toast: { success: jest.fn(), inlineError: jest.fn() } }));
jest.mock("@/components/ui/ConfirmDialog", () => ({ confirmDialog: jest.fn() }));
jest.mock("./PassDepartmentDialog", () => ({
  usePassDepartmentPicker: () => ({ pick: jest.fn(), dialog: null }),
}));
jest.mock("./StaffApplicationAnswerList", () => ({ StaffApplicationAnswerList: () => null }));
jest.mock("./StaffApplicantInfoTable", () => ({ StaffApplicantInfoTable: () => null }));
jest.mock("./api", () => ({
  getReviewableStaffRecruitments: jest.fn(),
  getStaffInterviewBoard: jest.fn(),
  getStaffInterviewSheet: jest.fn(),
  getStaffApplicationDetail: jest.fn(),
}));

import {
  getReviewableStaffRecruitments,
  getStaffInterviewBoard,
  getStaffInterviewSheet,
  getStaffApplicationDetail,
} from "./api";
import { StaffInterviewManageView } from "./StaffInterviewManageView";

const round: AdminStaffRecruitmentRound = {
  recruitment_id: 2,
  title: "가상 모집",
  summary: null,
  description: null,
  act_year: 2026,
  act_semester: 2,
  semester_label: "2026년 2학기",
  starts_at: null,
  ends_at: null,
  publication_status: "PUBLISHED",
  application_status: "CLOSED",
  application_open: false,
  application_unavailable_reason: null,
  departments: [],
  questions: [],
  updated_at: "2026-01-01T00:00:00",
  ended_at: null,
  close_reason: null,
  version: 1,
};

const sheet = {
  application_id: 1,
  applicant_name: "가상 지원자",
  status: "DONE",
  assigned_slot: null,
  slot_minutes: 30,
  common_questions: [{ question_id: 11, content: "지원 동기", answer: null }],
  first_department: null,
  second_department: null,
  extra_questions: [],
  passed_department: null,
  results_finalized: false,
} as StaffInterviewSheet;

describe("StaffInterviewManageView", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("keeps an open interview record when the tab is hidden and shown again", async () => {
    jest.mocked(getReviewableStaffRecruitments).mockResolvedValue([round]);
    jest.mocked(getStaffInterviewBoard).mockResolvedValue({
      slot_minutes: 30,
      results_finalized: false,
      staff_registration_completed: false,
      cards: [{
        application_id: 1,
        applicant_name: "가상 지원자",
        assigned_slot: null,
        first_department: null,
        second_department: null,
        status: "DONE",
        passed_department: null,
      }],
    });
    jest.mocked(getStaffInterviewSheet).mockResolvedValue(sheet);
    jest.mocked(getStaffApplicationDetail).mockResolvedValue({} as Awaited<ReturnType<typeof getStaffApplicationDetail>>);

    render(<StaffInterviewManageView recruitmentId={2} isPresidentTeam={false} />);
    fireEvent.click(await screen.findByRole("button", { name: "가상 지원자 면접 기록 열기" }));
    const answer = await screen.findByRole("textbox", { name: "공통 질문 1번 답변" });
    const visibility = jest.spyOn(document, "visibilityState", "get");
    try {
      visibility.mockReturnValue("hidden");
      fireEvent(document, new Event("visibilitychange"));
      visibility.mockReturnValue("visible");
      fireEvent(document, new Event("visibilitychange"));
      fireEvent.focus(window);
      jest.useFakeTimers();
      act(() => jest.advanceTimersByTime(16_000));

      expect(screen.getByRole("textbox", { name: "공통 질문 1번 답변" })).toBe(answer);
      expect(getReviewableStaffRecruitments).toHaveBeenCalledTimes(1);
      expect(getStaffInterviewBoard).toHaveBeenCalledTimes(1);
      expect(getStaffInterviewSheet).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
      visibility.mockRestore();
    }
  });

  it("hides interview data when the server denies board access", async () => {
    jest.mocked(getReviewableStaffRecruitments).mockResolvedValue([round]);
    jest.mocked(getStaffInterviewBoard).mockRejectedValue({ response: { status: 403 } });

    render(<StaffInterviewManageView recruitmentId={2} isPresidentTeam={false} />);

    expect((await screen.findByRole("alert")).textContent).toBe("면접 기록 열람 권한이 만료되었거나 회수되었습니다.");
    expect(screen.queryByRole("button", { name: "가상 지원자 면접 기록 열기" })).toBeNull();
  });
});
