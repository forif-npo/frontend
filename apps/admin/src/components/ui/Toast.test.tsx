/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Toast, toast } from "./Toast";
import { DialogFooter } from "./dialog";

describe("Toast", () => {
  beforeEach(() => toast.clear());
  afterEach(() => {
    jest.useRealTimers();
  });

  it("상태를 색에 의존하지 않고 텍스트와 아이콘 의미로 알린다", () => {
    render(
      <>
        <div role="dialog">
          <DialogFooter>
            <button type="button">저장</button>
          </DialogFooter>
        </div>
        <Toast />
      </>,
    );

    act(() => {
      toast.success("저장했습니다.");
      toast.inlineError("저장하지 못했습니다.");
    });

    expect(screen.getByRole("status").textContent).toContain("저장했습니다.");
    expect(screen.getByRole("alert").textContent).toContain("저장하지 못했습니다.");
    expect(
      screen.getByRole("alert").parentElement?.getAttribute(
        "data-inline-error-actions",
      ),
    ).not.toBeNull();
    expect(screen.getByRole("alert").querySelector("button")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "알림 닫기" })[0]);
    expect(screen.queryByText("저장했습니다.")).toBeNull();
    screen.getByRole("button", { name: "저장" }).focus();
    act(() => toast.success("다음 저장 완료"));
    expect(screen.queryByText("저장하지 못했습니다.")).toBeNull();
  });

  it("같은 알림을 중복 표시하지 않고 최대 세 개를 유지한다", () => {
    render(<Toast />);

    act(() => {
      toast.info("첫 알림");
      toast.info("첫 알림");
      toast.info("둘째 알림");
      toast.info("셋째 알림");
      toast.info("넷째 알림");
    });

    expect(screen.getAllByRole("status")).toHaveLength(3);
    expect(screen.queryByText("첫 알림")).toBeNull();
  });

  it("일정 시간이 지나면 알림을 닫는다", () => {
    jest.useFakeTimers();
    render(<Toast />);

    act(() => toast.success("저장했습니다."));
    act(() => jest.advanceTimersByTime(5000));

    expect(screen.queryByText("저장했습니다.")).toBeNull();
  });

  it("버튼 영역 근처에 오류를 표시하고 다이얼로그 입력이 바뀌면 지운다", () => {
    render(
      <>
        <div data-testid="actions" data-inline-error-actions>
          <button type="button">불러오기</button>
        </div>
        <div role="dialog">
          <input aria-label="제목" />
          <DialogFooter>
            <button type="button">생성</button>
          </DialogFooter>
        </div>
        <Toast />
      </>,
    );

    const importButton = screen.getByRole("button", { name: "불러오기" });
    act(() => {
      toast.inlineError("불러올 기준이 없습니다.", { anchor: importButton });
    });
    expect(screen.getByRole("alert").parentElement).toBe(
      screen.getByTestId("actions"),
    );

    screen.getByRole("button", { name: "생성" }).focus();
    act(() => {
      toast.inlineError("이미 등록된 해커톤입니다.");
    });
    expect(screen.getByRole("alert").textContent).toBe("이미 등록된 해커톤입니다.");

    fireEvent.input(screen.getByRole("textbox", { name: "제목" }), {
      target: { value: "새 제목" },
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

