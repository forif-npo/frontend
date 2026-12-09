/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import type { ChangeEvent, ComponentProps, ReactElement, ReactNode } from "react";

jest.mock("@/components/ui/Toast", () => ({
  toast: { inlineError: jest.fn(), success: jest.fn() },
}));
jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: { children: ReactNode }) => <>{children}</>,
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
jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: ComponentProps<"button">) => (
    <button {...props}>{children}</button>
  ),
}));
jest.mock("@/components/ui/input", () => ({
  Input: (props: ComponentProps<"input">) => <input {...props} />,
}));
jest.mock("@/components/ui/select", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const SelectValue = () => null;
  const SelectTrigger = () => null;
  const SelectContent = () => null;
  const SelectItem = () => null;

  type SelectChild = ReactElement<{
    id?: string;
    value?: string;
    children?: React.ReactNode;
    placeholder?: string;
  }>;

  function Select({
    children,
    value,
    disabled,
    onValueChange,
  }: {
    children: ReactNode;
    value?: string;
    disabled?: boolean;
    onValueChange: (value: string) => void;
  }) {
    const childElements = React.Children.toArray(children) as SelectChild[];
    const trigger = childElements.find((child) => child.type === SelectTrigger);
    const content = childElements.find((child) => child.type === SelectContent);
    const placeholder = React.Children.toArray(trigger?.props.children).find(
      (child) => React.isValidElement(child) && child.type === SelectValue,
    ) as SelectChild | undefined;
    const options = React.Children.toArray(content?.props.children) as SelectChild[];

    return React.createElement(
      "select",
      {
        id: trigger?.props.id,
        value: value ?? "",
        disabled,
        onChange: (event: ChangeEvent<HTMLSelectElement>) =>
          onValueChange(event.target.value),
      },
      React.createElement("option", { value: "" }, placeholder?.props.placeholder),
      ...options.map((option) =>
        React.createElement(
          "option",
          { key: option.props.value, value: option.props.value },
          option.props.children,
        ),
      ),
    );
  }

  return { Select, SelectValue, SelectTrigger, SelectContent, SelectItem };
});
jest.mock("@/components/ui/label", () => ({
  Label: (props: ComponentProps<"label">) => <label {...props} />,
}));
jest.mock("@/features/semester/api", () => ({ getCurrentSemester: jest.fn() }));
jest.mock("@core/utils/api-client", () => ({ handleApiError: jest.fn() }));
jest.mock("./api", () => ({ addOperator: jest.fn(async () => undefined) }));

import { addOperator } from "./api";
import { AddOperatorDialog } from "./add-operator-dialog";

function selectValue(label: string, value: string) {
  fireEvent.change(screen.getByRole("combobox", { name: label }), {
    target: { value },
  });
}

describe("AddOperatorDialog", () => {
  it("adds the selected next semester president to that semester", async () => {
    render(
      <AddOperatorDialog
        open
        onOpenChange={jest.fn()}
        onAdded={() => undefined}
        targetSemesterLabel="27-1"
        isIncumbentPresident
        availableDepartments={["회장단", "SW"]}
        availableTitles={["팀장"]}
      />,
    );

    fireEvent.change(screen.getByLabelText("학번"), {
      target: { value: "20260002" },
    });
    selectValue("소속 팀", "회장단");
    selectValue("직책 (선택)", "회장");
    fireEvent.click(screen.getByRole("button", { name: "추가" }));

    await waitFor(() =>
      expect(addOperator).toHaveBeenCalledWith({
        user_id: 20260002,
        act_year: 2027,
        act_semester: 1,
        club_department: "회장단",
        user_title: "회장",
      }),
    );
  });

  it("keeps the add button visible but disabled for an upcoming president appointing leadership", async () => {
    jest.mocked(addOperator).mockClear();
    render(
      <AddOperatorDialog
        open
        onOpenChange={jest.fn()}
        onAdded={() => undefined}
        targetSemesterLabel="27-1"
        isIncumbentPresident={false}
        availableDepartments={["SW"]}
        availableTitles={[]}
      />,
    );

    selectValue("직책 (선택)", "회장");

    const addButton = screen.getByRole("button", {
      name: "추가",
    }) as HTMLButtonElement;
    expect(addButton.disabled).toBe(true);
    fireEvent.click(addButton);
    expect(addOperator).not.toHaveBeenCalled();
  });

  it("allows a non-incumbent president-team member to assign SW", async () => {
    jest.mocked(addOperator).mockClear();
    render(
      <AddOperatorDialog
        open
        onOpenChange={jest.fn()}
        onAdded={() => undefined}
        targetSemesterLabel="26-2"
        isIncumbentPresident={false}
        availableDepartments={["SW"]}
        availableTitles={["팀원"]}
      />,
    );

    fireEvent.change(screen.getByLabelText("학번"), {
      target: { value: "20260002" },
    });
    selectValue("소속 팀", "SW");

    const addButton = screen.getByRole("button", {
      name: "추가",
    }) as HTMLButtonElement;
    expect(addButton.disabled).toBe(false);
    fireEvent.click(addButton);
    await waitFor(() =>
      expect(addOperator).toHaveBeenCalledWith(
        expect.objectContaining({ club_department: "SW" }),
      ),
    );
  });

  it("sends a team name without its display suffix", async () => {
    jest.mocked(addOperator).mockClear();
    render(
      <AddOperatorDialog
        open
        onOpenChange={jest.fn()}
        onAdded={() => undefined}
        targetSemesterLabel="27-1"
        isIncumbentPresident
        availableDepartments={["SW"]}
        availableTitles={[]}
      />,
    );

    fireEvent.change(screen.getByLabelText("학번"), {
      target: { value: "20260002" },
    });
    selectValue("소속 팀", "SW");
    fireEvent.click(screen.getByRole("button", { name: "추가" }));

    await waitFor(() =>
      expect(addOperator).toHaveBeenCalledWith(
        expect.objectContaining({ club_department: "SW" }),
      ),
    );
  });
});
