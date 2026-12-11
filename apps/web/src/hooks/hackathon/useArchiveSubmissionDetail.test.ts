/** @jest-environment jsdom */
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("@core/utils/api-client", () => ({
  apiClient: { get: jest.fn() },
}));
jest.mock("ky", () => ({
  HTTPError: class MockHTTPError extends Error {},
}));

import { apiClient } from "@core/utils/api-client";
import { HTTPError } from "ky";
import { useArchiveSubmissionDetail } from "./useArchiveSubmissionDetail";

const mockedGet = apiClient.get as jest.MockedFunction<typeof apiClient.get>;

function httpError(status: number) {
  const error = Object.assign(Object.create(HTTPError.prototype), {
    response: { status },
  });
  return error as HTTPError;
}

describe("useArchiveSubmissionDetail", () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows a not-found message when the submission endpoint returns 404", async () => {
    mockedGet.mockReturnValue({
      json: () => Promise.reject(httpError(404)),
    } as never);

    const { result } = renderHook(() => useArchiveSubmissionDetail(42));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe("제출물을 찾을 수 없습니다.");
    expect(result.current.submission).toBeNull();
  });

  it("hides request details for other request failures", async () => {
    mockedGet.mockReturnValue({
      json: () =>
        Promise.reject(
          new Error("Request failed: https://internal.test/api/secret"),
        ),
    } as never);

    const { result } = renderHook(() => useArchiveSubmissionDetail(42));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe(
      "제출물 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.",
    );
    expect(result.current.error).not.toContain("internal.test");
    expect(result.current.submission).toBeNull();
  });
});
