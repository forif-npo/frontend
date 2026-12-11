import type { ApiResponse, CursorPageResponse } from "@core/types/api";
import type { Hackathon } from "@core/types/hackathon";
import { apiClient } from "@core/utils/api-client";

/** 현재 진행 중인 해커톤을 가져옵니다. 종료된 해커톤은 배너 대상에서 제외합니다. */
export async function getCurrentHackathonForBanner(): Promise<Hackathon | null> {
  const response = await apiClient
    .get("api/v1/hackathons", { cache: "no-cache" })
    .json<ApiResponse<CursorPageResponse<Hackathon>>>();

  const hackathons = response.data?.content ?? [];
  return hackathons.find((hackathon) => hackathon.status !== "ENDED") ?? null;
}
