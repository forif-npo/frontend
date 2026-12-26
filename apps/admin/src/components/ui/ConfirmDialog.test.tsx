/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "@jest/globals";
import { ConfirmDialog, confirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("취소와 확인을 구분하고 대기 중인 요청을 순서대로 보여준다", async () => {
    render(<ConfirmDialog />);

    let first!: Promise<boolean>;
    let second!: Promise<boolean>;
    act(() => {
      first = confirmDialog({
        title: "첫 번째 작업",
        description: "첫 번째 작업을 진행할까요?",
        confirmLabel: "진행",
      });
      second = confirmDialog({
        title: "두 번째 작업",
        description: "두 번째 작업을 진행할까요?",
        confirmLabel: "진행",
      });
    });

    expect(screen.getByRole("dialog").textContent).toContain("첫 번째 작업");
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    await expect(first).resolves.toBe(false);

    expect(screen.getByRole("dialog").textContent).toContain("두 번째 작업");
    fireEvent.click(screen.getByRole("button", { name: "진행" }));
    await expect(second).resolves.toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("닫기 버튼 문구를 지정할 수 있다", async () => {
    render(<ConfirmDialog />);

    let result!: Promise<boolean>;
    act(() => {
      result = confirmDialog({
        title: "면접 배정 취소",
        description: "배정을 취소하시겠습니까?",
        confirmLabel: "배정 취소",
        cancelLabel: "닫기",
      });
    });

    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    await expect(result).resolves.toBe(false);
  });
});
