/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { ComponentProps, ReactNode } from "react";

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    refresh: jest.fn(),
  }),
}));
jest.mock("@/components/list/data-table", () => ({ DataTable: () => null }));
jest.mock("@/components/list/dropdown-menu", () => ({
  DropdownMenuItem: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock("@/components/list/search-bar", () => ({ SearchBar: () => null }));
jest.mock("@/components/page-header", () => ({ PageHeader: () => null }));
jest.mock("@/components/ui/Toast", () => ({
  toast: { inlineError: jest.fn(), success: jest.fn() },
}));
jest.mock("@/components/ui/badge", () => ({
  Badge: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: ComponentProps<"button">) => (
    <button {...props}>{children}</button>
  ),
}));
jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children, open }: { children: ReactNode; open: boolean }) =>
    open ? <>{children}</> : null,
  DialogContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogDescription: ({ children }: { children: ReactNode }) => (
    <p>{children}</p>
  ),
  DialogFooter: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));
jest.mock("@/components/ui/input", () => ({
  Input: (props: ComponentProps<"input">) => <input {...props} />,
}));
jest.mock("@/components/ui/label", () => ({
  Label: ({ children, ...props }: ComponentProps<"label">) => (
    <label {...props}>{children}</label>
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
    <select
      value={value}
      disabled={disabled}
      onChange={(event) => onValueChange(event.target.value)}
    >
      {children}
    </select>
  ),
  SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectItem: ({ children, value }: { children: ReactNode; value: string }) => (
    <option value={value}>{children}</option>
  ),
  SelectTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectValue: () => null,
}));
jest.mock("@/components/ui/textarea", () => ({
  Textarea: (props: ComponentProps<"textarea">) => <textarea {...props} />,
}));
jest.mock("@core/utils/api-client", () => ({
  handleApiError: jest.fn(),
}));
jest.mock("./api", () => ({
  createHackathon: jest.fn(),
  deleteHackathon: jest.fn(),
  fetchSubmissionStatuses: jest.fn(),
  updateHackathon: jest.fn(),
  updateHackathonStatus: jest.fn(),
}));
jest.mock("./columns", () => ({ columns: [] }));

import { createHackathon } from "./api";
import { HackathonView } from "./hackathon-view";

const mockedCreateHackathon = createHackathon as jest.MockedFunction<
  typeof createHackathon
>;

function renderCreateForm() {
  render(<HackathonView initialData={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "새 해커톤 만들기" }));
}

function fillEventDates() {
  fireEvent.change(screen.getByLabelText("모집 시작 *"), {
    target: { value: "2027-01-01" },
  });
  fireEvent.change(screen.getByLabelText("모집 마감일 *"), {
    target: { value: "2027-01-02" },
  });
  fireEvent.change(screen.getByLabelText("대회 시작 일시 *"), {
    target: { value: "2027-01-03T10:00" },
  });
  fireEvent.change(screen.getByLabelText("대회 종료 일시 *"), {
    target: { value: "2027-01-03T18:00" },
  });
}

describe("HackathonView form validation", () => {
  beforeEach(() => {
    mockedCreateHackathon.mockReset();
  });

  it("rejects an end time that is not after the start time", () => {
    renderCreateForm();
    fillEventDates();
    fireEvent.change(screen.getByLabelText("대회 종료 일시 *"), {
      target: { value: "2027-01-03T09:00" },
    });

    fireEvent.click(screen.getByRole("button", { name: "생성" }));

    expect(screen.getByRole("alert").textContent).toBe(
      "대회 종료 일시는 대회 시작 일시보다 늦어야 합니다.",
    );
    expect(createHackathon).not.toHaveBeenCalled();
  });

  it("rejects a non-integer held year", () => {
    renderCreateForm();
    fillEventDates();
    fireEvent.change(screen.getByLabelText("연도"), {
      target: { value: "2027.5" },
    });
    fireEvent.change(screen.getByLabelText("제목"), {
      target: { value: "테스트 해커톤" },
    });

    fireEvent.click(screen.getByRole("button", { name: "생성" }));

    expect(screen.getByRole("alert").textContent).toBe(
      "연도와 학기를 올바르게 입력해주세요.",
    );
    expect(createHackathon).not.toHaveBeenCalled();
  });
});
