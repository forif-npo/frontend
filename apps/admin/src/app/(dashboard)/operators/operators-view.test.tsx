/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import type { ComponentProps, ReactNode } from "react";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));
jest.mock("lucide-react", () => ({
  Check: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
  Download: () => null,
  UserPlus: () => null,
}));
jest.mock("xlsx", () => ({
  utils: {},
  writeFile: jest.fn(),
}));
jest.mock("@/components/ui/Toast", () => ({
  toast: { inlineError: jest.fn(), success: jest.fn() },
}));
jest.mock("@core/utils/api-client", () => ({ handleApiError: jest.fn() }));
jest.mock("@core/utils/phone-number", () => ({
  formatPhoneNumber: (value: string) => value,
}));
jest.mock("@/hooks/use-list-view-filters", () => ({
  useListViewFilters: () => ({
    searchQuery: "",
    setSearchQuery: jest.fn(),
    handleSemesterChange: jest.fn(),
    handleSearch: jest.fn(),
    handlePageChange: jest.fn(),
    handleSortingChange: jest.fn(),
    sorting: [],
  }),
}));
jest.mock("@/components/list/data-table", () => ({
  DataTable: ({
    data,
    renderRowActions,
  }: {
    data: Array<{ userId: number }>;
    renderRowActions: (row: { userId: number }) => ReactNode;
  }) => <>{renderRowActions(data[0] as { userId: number })}</>,
}));
jest.mock("@/components/list/dropdown-menu", () => ({
  DropdownMenuItem: ({ children, ...props }: ComponentProps<"button">) => (
    <button {...props}>{children}</button>
  ),
}));
jest.mock("@/components/list/offset-pagination", () => ({
  OffsetPagination: () => null,
}));
jest.mock("@/components/list/search-bar", () => ({ SearchBar: () => null }));
jest.mock("@/components/list/semester-tabs", () => ({
  SemesterTabs: () => null,
}));
jest.mock("@/components/page-header", () => ({ PageHeader: () => null }));
jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: ComponentProps<"button">) => (
    <button {...props}>{children}</button>
  ),
}));
jest.mock("@/components/ui/input", () => ({
  Input: (props: ComponentProps<"input">) => <input {...props} />,
}));
jest.mock("@/components/ui/label", () => ({
  Label: ({ children, ...props }: ComponentProps<"label">) => (
    <label {...props}>{children}</label>
  ),
}));
jest.mock("@/components/ui/textarea", () => ({
  Textarea: (props: ComponentProps<"textarea">) => <textarea {...props} />,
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
jest.mock("./add-operator-dialog", () => ({ AddOperatorDialog: () => null }));
jest.mock("./api", () => ({
  deleteOperator: jest.fn(),
  fetchOperators: jest.fn(),
  updateOperator: jest.fn(),
  updateOperatorProfileImage: jest.fn(),
}));
jest.mock("./columns", () => ({ columns: [] }));
import { OperatorsView } from "./operators-view";

describe("OperatorsView", () => {
  it("opens the edit dialog when a regular operator edits their own row", () => {
    render(
      <OperatorsView
        initialData={[
          {
            id: 1,
            userId: 20260001,
            name: "홍길동",
            title: "팀원",
            department: "개발팀",
            phoneNum: "01011112222",
            profImgUrl: "",
            introTag: "백엔드",
            selfIntro: "안녕하세요.",
            graduateYear: 2027,
            actYear: 2026,
            actSemester: 2,
          },
        ]}
        currentSemester="2026-2"
        semesterOptions={["전체", "2026-2"]}
        canManageOperators={false}
        isIncumbentPresident={false}
        currentUserId={20260001}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "운영진 정보 수정" }));

    expect(
      screen.getByRole("heading", { name: "운영진 정보 수정" }),
    ).not.toBeNull();
    expect(screen.getByText(/운영진의 정보를 수정해주세요/)).not.toBeNull();
    expect(
      screen.getByText(/사진은 부원 마이페이지와 운영진 소개에도 업로드됩니다/),
    ).not.toBeNull();
    expect(
      (screen.getByRole("combobox", { name: "직급" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("combobox", { name: "부서" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("keeps leadership deletion visible but disabled for an upcoming president", () => {
    render(
      <OperatorsView
        initialData={[
          {
            id: 2,
            userId: 20260002,
            name: "차기 부회장",
            title: "부회장",
            department: "기획팀",
            phoneNum: "01011112222",
            profImgUrl: "",
            introTag: "기획",
            selfIntro: "안녕하세요.",
            graduateYear: 2027,
            actYear: 2027,
            actSemester: 1,
          },
        ]}
        currentSemester="2027-1"
        semesterOptions={["전체", "2027-1"]}
        canManageOperators
        isIncumbentPresident={false}
        currentUserId={20260001}
      />,
    );

    expect(
      (
        screen.getByRole("button", {
          name: "운영진 정보 삭제",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "운영진 정보 수정" }));
    expect(
      (screen.getByRole("combobox", { name: "직급" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("combobox", { name: "부서" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("allows a non-incumbent president-team member to edit or delete SW roster entries", () => {
    render(
      <OperatorsView
        initialData={[
          {
            id: 3,
            userId: 20260003,
            name: "SW 운영진",
            title: "팀원",
            department: "SW",
            phoneNum: "01011112222",
            profImgUrl: "",
            introTag: "",
            selfIntro: "",
            graduateYear: null,
            actYear: 2026,
            actSemester: 2,
          },
        ]}
        currentSemester="2026-2"
        semesterOptions={["전체", "2026-2"]}
        canManageOperators
        isIncumbentPresident={false}
        currentUserId={20260001}
      />,
    );

    expect(
      (screen.getByRole("button", { name: "운영진 정보 삭제" }) as HTMLButtonElement).disabled,
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "운영진 정보 수정" }));
    expect(
      (screen.getByRole("combobox", { name: "부서" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });
});
