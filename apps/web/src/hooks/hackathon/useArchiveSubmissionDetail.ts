"use client";
import { apiClient } from "@core/utils/api-client";
import type { ApiResponse } from "@core/types/api";
import type { ArchiveSubmissionDetail } from "@core/types/hackathon";
import { HTTPError } from "ky";
import { useEffect, useState } from "react";

/**
 * 아카이브 제출물 상세를 가져옵니다.
 * GET /api/v1/archive/submissions/{submissionId} (단건 조회 - data: T)
 */
export const useArchiveSubmissionDetail = (submissionId: number | null) => {
  const [submission, setSubmission] = useState<ArchiveSubmissionDetail | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!submissionId) {
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    setError(null);

    apiClient
      .get(`api/v1/archive/submissions/${submissionId}`)
      .json<ApiResponse<ArchiveSubmissionDetail>>()
      .then((res) => {
        if (!mounted) return;
        setSubmission(res.data);
      })
      .catch((e) => {
        if (!mounted) return;
        // 요청 URL 등 내부 정보가 담긴 원본 메시지는 화면에 노출하지 않는다.
        setError(
          e instanceof HTTPError && e.response.status === 404
            ? "제출물을 찾을 수 없습니다."
            : "제출물 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.",
        );
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [submissionId]);

  return { submission, loading, error };
};
