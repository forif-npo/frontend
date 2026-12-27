/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { ReactNode } from "react";
import type { StaffInterviewSchedule, StaffInterviewScheduleApplicant } from "@core/types/staff-recruitment";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/components/page-header", () => ({ PageHeader: () => null }));
jest.mock("@ui/components/client", () => ({
  TimeSlotGrid: ({ disabled }: { disabled?: boolean }) => (
    <button type="button" aria-label="면접 가능 시간 선택표" disabled={disabled} />
  ),
}));
jest.mock("@core/utils/api-client", () => ({ handleApiError: jest.fn() }));
jest.mock("@/components/ui/Toast", () => ({
  toast: { success: jest.fn(), inlineError: jest.fn() },
}));
jest.mock("@/components/ui/ConfirmDialog", () => ({
  confirmDialog: jest.fn(),
}));
jest.mock("@/components/list/data-table", () => ({
  DataTable: ({
    data,
    renderRow,
  }: {
    data: StaffInterviewScheduleApplicant[];
    renderRow: (applicant: StaffInterviewScheduleApplicant) => ReactNode;
  }) => (
    <table>
      <tbody>{data.map(renderRow)}</tbody>
    </table>
  ),
}));
jest.mock("@/components/list/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DropdownMenuActionTrigger: ({
    label,
    disabled,
  }: {
    label: string;
    disabled?: boolean;
  }) => <button type="button" aria-label={label} disabled={disabled} />,
  DropdownMenuContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DropdownMenuItem: ({
    children,
    onSelect,
    disabled,
  }: {
    children: ReactNode;
    onSelect?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={onSelect}>
      {children}
    </button>
  ),
}));
jest.mock("@/components/ui/select", () => ({
  Select: ({
    children,
    value,
    onValueChange,
    disabled,
  }: {
    children: ReactNode;
    value: string;
    onValueChange: (value: string) => void;
    disabled?: boolean;
  }) => (
    <select value={value} disabled={disabled} onChange={(event) => onValueChange(event.target.value)}>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: ({ children, value }: { children: ReactNode; value: string }) => (
    <option value={value}>{children}</option>
  ),
}));
jest.mock("./api", () => ({
  getStaffInterviewSchedule: jest.fn(),
  getStaffRecruitments: jest.fn(),
  assignStaffInterview: jest.fn(),
  unassignStaffInterview: jest.fn(),
  saveStaffInterviewHostSlots: jest.fn(),
  confirmStaffInterviewSchedule: jest.fn(),
  cancelStaffInterviewScheduleConfirmation: jest.fn(),
}));

import { confirmDialog } from "@/components/ui/ConfirmDialog";
import {
  assignStaffInterview,
  cancelStaffInterviewScheduleConfirmation,
  getStaffInterviewSchedule,
  getStaffRecruitments,
  unassignStaffInterview,
} from "./api";
import { StaffInterviewScheduleView } from "./StaffInterviewScheduleView";

const originalSlot = { date: "2026-12-04", start_minute: 1050 };
const nextSlot = { date: "2026-12-04", start_minute: 1080 };
const schedule: StaffInterviewSchedule = {
  plan: {
    interview_plan_id: 1,
    recruitment_id: 2,
    dates: ["2026-12-04"],
    start_hour: 17,
    end_hour: 19,
    slot_minutes: 30,
    required: true,
    guide: null,
    version: 1,
  },
  host_slots: [originalSlot, nextSlot],
  applicants: [
    {
      application_id: 3,
      applicant_name: "가상 지원자",
      applicant_department: null,
      applied_departments: [],
      available_slots: [originalSlot, nextSlot],
      assigned_slot: originalSlot,
    },
  ],
  confirmed_at: null,
  results_finalized: false,
};

describe("StaffInterviewScheduleView assignment actions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getStaffInterviewSchedule).mockResolvedValue(schedule);
    jest.mocked(getStaffRecruitments).mockResolvedValue([]);
    jest.mocked(unassignStaffInterview).mockResolvedValue({
      ...schedule,
      applicants: [{ ...schedule.applicants[0], assigned_slot: null }],
    });
    jest.mocked(assignStaffInterview).mockResolvedValue({
      ...schedule,
      applicants: [{ ...schedule.applicants[0], assigned_slot: nextSlot }],
    });
    jest.mocked(cancelStaffInterviewScheduleConfirmation).mockResolvedValue(schedule);
  });

  it("locks assignments while confirmed and unlocks them after canceling confirmation", async () => {
    jest.mocked(getStaffInterviewSchedule).mockResolvedValue({
      ...schedule,
      confirmed_at: "2026-12-03T12:00:00+09:00",
    });
    jest.mocked(confirmDialog).mockResolvedValue(true);
    render(<StaffInterviewScheduleView recruitmentId={2} />);

    const cancel = await screen.findByRole("button", { name: "일정 확정 취소" });
    expect((screen.getByRole("button", { name: "면접 가능 시간 선택표" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "가상 지원자 배정 취소" })).toBeNull();
    expect((screen.getByRole("button", { name: "가상 지원자 면접 배정 관리" }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("button", { name: "배정 취소" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "배정 수정" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "일정 확정" })).toBeNull();

    fireEvent.click(cancel);
    await waitFor(() => expect(cancelStaffInterviewScheduleConfirmation).toHaveBeenCalledWith(2));
    expect(await screen.findByRole("button", { name: "일정 확정" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "가상 지원자 배정 취소" })).not.toBeNull();
    expect((screen.getByRole("button", { name: "배정 수정" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps confirmation cancellation and assignments disabled after results are finalized", async () => {
    jest.mocked(getStaffInterviewSchedule).mockResolvedValue({
      ...schedule,
      confirmed_at: "2026-12-03T12:00:00+09:00",
      results_finalized: true,
    });
    render(<StaffInterviewScheduleView recruitmentId={2} />);

    expect((await screen.findByRole("button", { name: "일정 확정 취소" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "가상 지원자 배정 취소" })).toBeNull();
    expect((screen.getByRole("button", { name: "가상 지원자 면접 배정 관리" }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("button", { name: "배정 취소" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "배정 수정" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("badge와 행 메뉴에서 취소 확인창을 닫아도 배정을 유지한다", async () => {
    jest
      .mocked(confirmDialog)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    render(<StaffInterviewScheduleView recruitmentId={2} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "가상 지원자 배정 취소" }),
    );
    await act(async () => {});
    expect(unassignStaffInterview).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "배정 취소" }));
    await act(async () => {});
    expect(unassignStaffInterview).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "가상 지원자 배정 취소" }));
    await waitFor(() =>
      expect(unassignStaffInterview).toHaveBeenCalledWith(2, 3),
    );
    expect(jest.mocked(confirmDialog).mock.calls[0][0]).toEqual(
      jest.mocked(confirmDialog).mock.calls[1][0],
    );
    expect(jest.mocked(confirmDialog).mock.calls[0][0].description).toBe(
      "가상 지원자의 면접 배정을 취소하시겠습니까?",
    );
    expect(jest.mocked(confirmDialog).mock.calls[1][0]).toEqual(
      jest.mocked(confirmDialog).mock.calls[2][0],
    );
  });

  it("edits an assignment in a dialog without a second confirmation", async () => {
    render(<StaffInterviewScheduleView recruitmentId={2} />);

    fireEvent.click(await screen.findByRole("button", { name: "배정 수정" }));
    const dialog = screen.getByRole("dialog", { name: "배정 수정" });
    expect(
      within(screen.getByRole("table", { hidden: true })).queryByRole(
        "button",
        { name: "저장" },
      ),
    ).toBeNull();
    expect(within(dialog).queryByLabelText("시작 시각 직접 입력")).toBeNull();
    const timeSelect = within(dialog).getAllByRole("combobox")[1] as HTMLSelectElement;
    expect(timeSelect.value).toBe("1050");
    fireEvent.change(timeSelect, {
      target: { value: "1080" },
    });
    expect(assignStaffInterview).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));
    await waitFor(() =>
      expect(assignStaffInterview).toHaveBeenCalledWith(2, 3, nextSlot),
    );
    expect(confirmDialog).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "배정 수정" })).toBeNull(),
    );
  });

  it("closes the edit dialog without changing the assignment", async () => {
    render(<StaffInterviewScheduleView recruitmentId={2} />);

    fireEvent.click(await screen.findByRole("button", { name: "배정 수정" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "배정 수정" })).getByRole(
        "button",
        { name: "취소" },
      ),
    );

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "배정 수정" })).toBeNull(),
    );
    expect(assignStaffInterview).not.toHaveBeenCalled();
  });
});
