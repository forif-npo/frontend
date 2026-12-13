/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import type { Hackathon } from "@core/types/hackathon";
import { RecruitingMain } from "./RecruitingMain";

jest.mock("@/components/MarkdownContent", () => ({
  MarkdownContent: ({ content }: { content: string }) => <div>{content}</div>,
}));

const hackathon = {
  hackathon_id: 1,
  title: "예시 해커톤",
  status: "RECRUITING",
  recruit_starts_at: "2026-12-10T00:00:00",
  recruit_ends_at: "2026-12-18T23:00:00",
  starts_at: "2026-12-23T10:00:00",
  ends_at: "2026-12-24T18:00:00",
} as Hackathon;

describe("RecruitingMain", () => {
  it("참가 신청 전에 확인 팝업을 띄우고 확인 후 신청한다", () => {
    const onRegister = jest.fn(() => Promise.resolve());
    render(
      <RecruitingMain
        hackathon={hackathon}
        isRegistered={false}
        participant={null}
        onRegister={onRegister}
        onCancelRegistration={() => Promise.resolve()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "참가 신청" }));
    expect(screen.getByRole("dialog").textContent).toContain(
      "해커톤 참가를 신청하시겠습니까?",
    );
    expect(onRegister).not.toHaveBeenCalled();

    const confirmButtons = screen.getAllByRole("button", {
      name: "참가 신청",
    });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!);
    expect(onRegister).toHaveBeenCalledTimes(1);
  });

  it("신청 취소 확인 창의 두 버튼을 닫기와 신청 취소로 구분한다", () => {
    const onCancelRegistration = jest.fn(() => Promise.resolve());
    render(
      <RecruitingMain
        hackathon={hackathon}
        isRegistered
        participant={null}
        onRegister={() => Promise.resolve()}
        onCancelRegistration={onCancelRegistration}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "신청 취소" }));

    expect(screen.getByRole("dialog").textContent).toContain(
      "아쉬워요! 정말 해커톤 참가 신청을 취소하시겠어요?\n해커톤 미참여 시 수료증 발급이 어렵습니다.",
    );
    expect(screen.getByRole("button", { name: "닫기" })).toBeTruthy();
    const confirmButtons = screen.getAllByRole("button", { name: "신청 취소" });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!);
    expect(onCancelRegistration).toHaveBeenCalledTimes(1);
  });
});
