/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import type { Hackathon } from "@core/types/hackathon";
import { RecruitingMain } from "./RecruitingMain";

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
  it("신청 취소 확인 창의 두 버튼을 닫기와 신청 취소로 구분한다", () => {
    const onCancelRegistration = jest.fn(() => Promise.resolve());
    render(
      <RecruitingMain
        hackathon={hackathon}
        isRegistered
        onRegister={() => Promise.resolve()}
        onCancelRegistration={onCancelRegistration}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "신청 취소" }));

    expect(screen.getByRole("button", { name: "닫기" })).toBeTruthy();
    const confirmButtons = screen.getAllByRole("button", { name: "신청 취소" });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!);
    expect(onCancelRegistration).toHaveBeenCalledTimes(1);
  });
});
