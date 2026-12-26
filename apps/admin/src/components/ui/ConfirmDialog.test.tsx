/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "@jest/globals";
import { ConfirmDialog, confirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("닫기와 확인을 구분하고 대기 중인 요청을 순서대로 보여준다", async () => {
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
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    await expect(first).resolves.toBe(false);

    expect(screen.getByRole("dialog").textContent).toContain("두 번째 작업");
    fireEvent.click(screen.getByRole("button", { name: "진행" }));
    await expect(second).resolves.toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.pointerEvents).not.toBe("none");
  });

  it("확인창을 연속해서 닫아도 화면 잠금이 남지 않는다", async () => {
    render(<ConfirmDialog />);

    for (let index = 0; index < 2; index += 1) {
      let result!: Promise<boolean>;
      act(() => {
        result = confirmDialog({
          title: "배정 취소",
          description: "배정을 취소하시겠습니까?",
          confirmLabel: "배정 취소",
        });
      });

      fireEvent.click(screen.getByRole("button", { name: "닫기" }));
      await expect(result).resolves.toBe(false);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.body.style.pointerEvents).not.toBe("none");
    }
  });
});
