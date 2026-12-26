"use client";
import { DataTable } from "@/components/list/data-table";
import { DropdownMenuItem } from "@/components/list/dropdown-menu";
import { OffsetPagination } from "@/components/list/offset-pagination";
import { SearchBar } from "@/components/list/search-bar";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { OnChangeFn, SortingState } from "@tanstack/react-table";
import { appendSortingParams } from "@/lib/list-sorting";
import { updateDues, withdrawRegistrations } from "./api";
import { duesColumns } from "./dues-columns";
import { createDuesUpdates, getDuesOutstandingCounts, type DuesStatusField } from "./dues-utils";
import { useDuesSelection } from "./use-dues-selection";
import type { DuesMember, DuesPageData } from "./types";

export function DuesView({
  initialData,
  initialSearch,
  initialDuesPaidFilter,
  initialGoogleFormSubmittedFilter,
  initialSorting,
}: {
  initialData: DuesPageData;
  initialSearch: string;
  initialDuesPaidFilter?: boolean;
  initialGoogleFormSubmittedFilter?: boolean;
  initialSorting: SortingState;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState(initialSearch);
  const [isSaving, setIsSaving] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [withdrawalTarget, setWithdrawalTarget] = useState<DuesMember | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const initialSortingKey = useMemo(
    () => JSON.stringify(initialSorting),
    [initialSorting],
  );
  const selectionResetKey = JSON.stringify({
    duesPaid: initialDuesPaidFilter,
    googleFormSubmitted: initialGoogleFormSubmittedFilter,
    search: initialSearch,
    sorting: initialSortingKey,
  });
  const { rowSelection, selectedMembers, updateRowSelection, clearSelection } =
    useDuesSelection({
      pageMembers: initialData.content,
      resetKey: selectionResetKey,
    });

  useEffect(() => {
    setSearch(initialSearch);
    setSorting(initialSorting);
  }, [initialSearch, initialSorting, initialSortingKey]);

  const focusSearchInput = () => {
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
  };

  const navigate = (next: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());

    Object.entries(next).forEach(([key, value]) =>
      value ? params.set(key, value) : params.delete(key),
    );

    router.push(`${pathname}?${params}`);
  };

  const requestNavigation = (next: Record<string, string | null>) => {
    if (isSaving || isWithdrawing) return;
    navigate(next);
  };

  const handleSortingChange: OnChangeFn<SortingState> = (updater) => {
    if (isSaving || isWithdrawing) return;

    const nextSorting =
      typeof updater === "function" ? updater(sorting) : updater;

    setSorting(nextSorting);

    const params = new URLSearchParams(searchParams.toString());
    params.delete("sort");
    params.set("page", "0");
    appendSortingParams(params, nextSorting);

    window.location.assign(`${pathname}?${params}`);
  };

  const updateMembers = async (
    members: DuesMember[],
    field: DuesStatusField,
    value: boolean,
    clearSelectionAfterSave = false,
  ) => {
    if (members.length === 0 || isSaving || isWithdrawing) return;

    try {
      setIsSaving(true);
      setError(null);

      await updateDues(createDuesUpdates(members, field, value));

      if (clearSelectionAfterSave) {
        clearSelection();
      }

      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "상태를 저장하지 못했습니다.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const updateSelected = (field: DuesStatusField, value: boolean) =>
    updateMembers(selectedMembers, field, value, true);

  const withdrawRegistration = async () => {
    if (!withdrawalTarget || isSaving || isWithdrawing) return;

    try {
      setIsWithdrawing(true);
      setError(null);

      await withdrawRegistrations([withdrawalTarget.userId]);

      setWithdrawalTarget(null);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "등록을 철회하지 못했습니다.",
      );
    } finally {
      setIsWithdrawing(false);
    }
  };

  const { formNotSubmitted, duesNotPaid } = getDuesOutstandingCounts(
    initialData.summary,
  );

  return (
    <div className="space-y-6 p-4 sm:p-6 md:p-8">
      <PageHeader
        title="회비 관리"
        description={`${initialData.semester.label} 계좌 입금 내역을 부원 정보와 대조해 회비 납부와 구글폼 제출 여부를 관리합니다.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="전체 합격 부원"
          value={initialData.summary.totalCount}
        />
        <SummaryCard
          label="구글폼 미제출"
          value={formNotSubmitted}
          tone="orange"
        />
        <SummaryCard label="회비 미납" value={duesNotPaid} tone="red" />
        <SummaryCard
          label="확인 완료"
          value={initialData.summary.completedCount}
          tone="green"
        />
      </div>

      <div className="space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchBar
            value={search}
            onChange={setSearch}
            onSearch={() =>
              requestNavigation({ search: search || null, page: "0" })
            }
            placeholder="입금자명 또는 부원 이름 검색"
            autoFocus
            selectOnFocus
            inputRef={searchInputRef}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant={
                initialGoogleFormSubmittedFilter === false
                  ? "default"
                  : "outline"
              }
              disabled={isSaving || isWithdrawing}
              onClick={() =>
                requestNavigation({
                  google_form_submitted:
                    initialGoogleFormSubmittedFilter === false ? null : "false",
                  page: "0",
                })
              }
            >
              구글폼 미제출자만 보기
            </Button>
            <Button
              type="button"
              variant={initialDuesPaidFilter === false ? "default" : "outline"}
              disabled={isSaving || isWithdrawing}
              onClick={() =>
                requestNavigation({
                  dues_paid: initialDuesPaidFilter === false ? null : "false",
                  page: "0",
                })
              }
            >
              회비 미납자만 보기
            </Button>
          </div>
        </div>
        {(isSaving || isWithdrawing) && (
          <span className="text-muted-foreground text-sm" role="status">
            처리 중...
          </span>
        )}
      </div>

      {initialSearch && (
        <p className="text-muted-foreground text-sm">
          <span className="text-foreground font-medium">“{initialSearch}”</span>
          검색 결과를 확인한 뒤 이름, 학번, 학과를 확인하고 입금 확인
          처리하세요.
        </p>
      )}

      <div className="bg-muted/30 flex flex-wrap items-center gap-2 rounded-md border p-3">
        <span className="mr-2 text-sm">{selectedMembers.length}명 선택</span>

        {selectedMembers.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            disabled={isSaving || isWithdrawing}
            onClick={clearSelection}
          >
            선택 해제
          </Button>
        )}

        <Button
          size="sm"
          disabled={!selectedMembers.length || isSaving || isWithdrawing}
          onClick={() => void updateSelected("googleFormSubmitted", true)}
        >
          구글폼 제출 처리
        </Button>

        <Button
          size="sm"
          disabled={!selectedMembers.length || isSaving || isWithdrawing}
          onClick={() => void updateSelected("duesPaid", true)}
        >
          입금 확인 처리
        </Button>
      </div>

      {error && (
        <p className="border-border-danger-light bg-danger-5 text-text-danger rounded-md border px-4 py-3 text-sm">
          {error}
        </p>
      )}

      <DataTable
        columns={duesColumns}
        data={initialData.content}
        showPagination={false}
        enableRowSelection
        getRowId={(member) => String(member.userId)}
        renderRowActions={(member) => (
          <>
            <DropdownMenuItem
              variant={member.duesPaid ? "destructive" : "default"}
              disabled={isSaving || isWithdrawing}
              onClick={() => {
                void updateMembers([member], "duesPaid", !member.duesPaid);
                focusSearchInput();
              }}
            >
              {member.duesPaid ? "입금 확인 취소" : "입금 확인 처리"}
            </DropdownMenuItem>

            <DropdownMenuItem
              variant={member.googleFormSubmitted ? "destructive" : "default"}
              disabled={isSaving || isWithdrawing}
              onClick={() =>
                void updateMembers(
                  [member],
                  "googleFormSubmitted",
                  !member.googleFormSubmitted,
                )
              }
            >
              {member.googleFormSubmitted
                ? "구글폼 제출 처리 취소"
                : "구글폼 제출 처리"}
            </DropdownMenuItem>

            <DropdownMenuItem
              variant="destructive"
              disabled={isSaving || isWithdrawing}
              onClick={() => setWithdrawalTarget(member)}
            >
              현재 학기 등록 철회
            </DropdownMenuItem>
          </>
        )}
        rowSelection={rowSelection}
        onRowSelectionChange={updateRowSelection}
        renderSelectionHeader={(table) => (
          <input
            type="checkbox"
            aria-label="현재 페이지 전체 선택 또는 전체 선택 해제"
            className="h-4 w-4 cursor-pointer"
            checked={table.getIsAllPageRowsSelected()}
            disabled={isSaving || isWithdrawing}
            onChange={() => {
              if (table.getIsAllPageRowsSelected()) {
                clearSelection();
                return;
              }

              table.toggleAllPageRowsSelected(true);
            }}
          />
        )}
        sorting={sorting}
        onSortingChange={handleSortingChange}
      />

      <OffsetPagination
        currentPage={initialData.currentPage}
        totalPages={initialData.totalPages}
        totalElements={initialData.totalElements}
        pageSize={initialData.pageSize}
        onPageChange={(page) => requestNavigation({ page: String(page) })}
      />

      <Dialog
        open={withdrawalTarget !== null}
        onOpenChange={(open) =>
          !open && !isWithdrawing && setWithdrawalTarget(null)
        }
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>이번 학기 등록을 철회할까요?</DialogTitle>
            <DialogDescription>
              {withdrawalTarget &&
                `${withdrawalTarget.userName} (${withdrawalTarget.userId})`}
              님의 합격 및 신청 이력은 유지됩니다. 회비 관리 대상에서는
              제외되며, 회비·구글폼 상태가 변경돼도 현재 학기 활동부원으로
              등록되지 않습니다.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isWithdrawing}
              onClick={() => setWithdrawalTarget(null)}
            >
              취소
            </Button>
            <Button
              variant="destructive"
              disabled={isWithdrawing}
              onClick={() => void withdrawRegistration()}
            >
              등록 철회
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "orange" | "red" | "green";
}) {
  const className = {
    default: "text-foreground",
    orange: "text-text-warning",
    red: "text-text-danger",
    green: "text-text-success",
  }[tone];

  return (
    <div className="rounded-md border p-4">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${className}`}>{value}명</p>
    </div>
  );
}
