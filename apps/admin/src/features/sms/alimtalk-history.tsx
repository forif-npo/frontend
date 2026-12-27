"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { formatPhoneNumber } from "@core/utils/phone-number";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/list/data-table";
import { handleApiError } from "@core/utils/api-client";
import { getAlimTalkHistory } from "./api";
import { InlineLoadingState } from "@ui/components/server";
import type { AlimTalkTemplate } from "./types";

type HistoryItem = Awaited<ReturnType<typeof getAlimTalkHistory>>["content"][number];

function formatHistoryDate(value: string | null) {
  if (!value) return "-";

  return value.replace("T", " ").replace(/\.\d+/, "");
}

export function AlimTalkHistory({
  templates,
}: {
  templates: AlimTalkTemplate[];
}) {
  const [items, setItems] = useState<
    Awaited<ReturnType<typeof getAlimTalkHistory>>["content"]
  >([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const templateNameById = useMemo(
    () =>
      new Map(
        templates.map((template) => [template.templateId, template.name]),
      ),
    [templates],
  );
  const columns = useMemo<ColumnDef<HistoryItem>[]>(
    () => [
      { id: "createdAt", header: "발송 시각", cell: ({ row }) => formatHistoryDate(row.original.createdAt) },
      {
        id: "template",
        header: "템플릿",
        cell: ({ row }) => row.original.templateId
          ? (templateNameById.get(row.original.templateId) ?? row.original.templateId)
          : "-",
      },
      { id: "receiver", header: "수신 번호", cell: ({ row }) => row.original.receiver ? formatPhoneNumber(row.original.receiver) : "-" },
      { id: "status", header: "상태", cell: ({ row }) => row.original.status ?? "-" },
      { id: "statusCode", header: "상태 코드", cell: ({ row }) => row.original.statusCode ?? "-" },
    ],
    [templateNameById],
  );

  const loadHistory = useCallback(async (cursor?: string) => {
    if (cursor) setIsLoadingMore(true);
    else setIsLoading(true);
    setError(null);

    try {
      const page = await getAlimTalkHistory({ cursor });
      setItems((previous) =>
        cursor ? [...previous, ...page.content] : page.content,
      );
      setNextCursor(page.nextCursor);
      setHasNext(page.hasNext);
    } catch (caught) {
      setError(await handleApiError(caught));
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  return (
    <section className="min-w-0 rounded-md border p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">발송 이력</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Solapi에 보관된 최근 6개월 알림톡 발송 내역입니다.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || isLoadingMore}
          onClick={() => void loadHistory()}
        >
          <RefreshCw className="mr-1 h-4 w-4" />
          새로고침
        </Button>
      </div>

      {error && (
        <p className="border-border-danger-light bg-danger-5 text-text-danger rounded-md border px-4 py-3 text-sm">
          발송 이력을 불러오지 못했습니다: {error}
        </p>
      )}

      {!error && isLoading && (
        <InlineLoadingState
          message="발송 이력을 불러오는 중입니다."
          className="flex h-32 items-center justify-center"
          textToneClassName="text-muted-foreground"
        />
      )}

      {!error && !isLoading && (
        <>
          <DataTable
            columns={columns}
            data={items}
            getRowId={(item) => item.messageId}
            showPagination={false}
            emptyMessage="최근 6개월 발송 이력이 없습니다."
          />

          {hasNext && nextCursor && (
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                variant="outline"
                disabled={isLoadingMore}
                onClick={() => void loadHistory(nextCursor)}
              >
                더 불러오기
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
