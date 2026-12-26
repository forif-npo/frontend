"use client";
import * as React from "react";
import type { ColumnDef, RowSelectionState, Table as ReactTable, OnChangeFn, SortingState } from "@tanstack/react-table";
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable } from "@tanstack/react-table";
import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/list/dropdown-menu";
import { OffsetPagination } from "@/components/list/offset-pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  renderRow?: (row: TData) => React.ReactNode;
  renderRowActions?: (row: TData) => React.ReactNode;
  getRowActionLabel?: (row: TData) => string;
  isRowActionDisabled?: (row: TData) => boolean;
  /** 드롭다운 대신 행 안에 직접 표시할 액션 UI */
  renderActionCell?: (row: TData) => React.ReactNode;
  actionColumnSize?: number;
  showPagination?: boolean;
  showHeader?: boolean;
  tableClassName?: string;
  tableContainerClassName?: string;
  /** 선택 결과를 사용하는 화면에서만 선택 열을 노출한다. */
  enableRowSelection?: boolean;
  getRowId?: (row: TData, index: number) => string;
  onSelectedRowsChange?: (rows: TData[]) => void;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  renderSelectionHeader?: (table: ReactTable<TData>) => React.ReactNode;
  emptyMessage?: React.ReactNode;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  /** 목록 맥락이 바뀌면 비제어 정렬을 초기화할 식별자 */
  resetSortingKey?: string | number;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  renderRow,
  renderRowActions,
  getRowActionLabel,
  isRowActionDisabled,
  renderActionCell,
  actionColumnSize,
  showPagination = true,
  showHeader = true,
  tableClassName,
  tableContainerClassName = "rounded-md border",
  enableRowSelection = false,
  getRowId,
  onSelectedRowsChange,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: controlledOnRowSelectionChange,
  renderSelectionHeader,
  emptyMessage = "결과가 없습니다.",
  sorting: controlledSorting,
  onSortingChange: controlledOnSortingChange,
  resetSortingKey,
}: DataTableProps<TData, TValue>) {
  const [localSorting, setLocalSorting] = React.useState<SortingState>([]);
  const [localRowSelection, setLocalRowSelection] =
    React.useState<RowSelectionState>({});
  const sorting = controlledSorting ?? localSorting;
  const onSortingChange = controlledOnSortingChange ?? setLocalSorting;
  const isExternallySorted = controlledSorting !== undefined;
  const rowSelection = controlledRowSelection ?? localRowSelection;
  const onRowSelectionChange =
    controlledOnRowSelectionChange ?? setLocalRowSelection;

  const displayColumns = React.useMemo<ColumnDef<TData, TValue>[]>(() => {
    const selectionColumn: ColumnDef<TData, TValue> = {
      id: "select",
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          {renderSelectionHeader?.(table) ?? (
            <input
              type="checkbox"
              aria-label="모든 행 선택"
              className="h-4 w-4 cursor-pointer"
              checked={table.getIsAllPageRowsSelected()}
              ref={(el) => {
                if (!el) return;
                el.indeterminate =
                  !table.getIsAllPageRowsSelected() &&
                  table.getIsSomePageRowsSelected();
              }}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                table.toggleAllPageRowsSelected(e.target.checked)
              }
            />
          )}
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            aria-label="행 선택"
            className="h-4 w-4 cursor-pointer"
            checked={row.getIsSelected()}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              row.toggleSelected(e.target.checked)
            }
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
      size: 52,
    };

    const actionColumn: ColumnDef<TData, TValue> = {
      id: "actions",
      header: () => <div className="w-10" />,
      cell: ({ row }) => {
        if (renderActionCell) {
          return (
            <div className="flex items-center justify-end gap-1">
              {renderActionCell(row.original)}
            </div>
          );
        }

        const rowActions = renderRowActions?.(row.original);
        if (!rowActions) return null;

        return (
          <div className="relative flex items-center justify-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground h-8 w-8"
                  disabled={isRowActionDisabled?.(row.original)}
                >
                  <MoreVertical className="h-4 w-4" />
                  <span className="sr-only">
                    {getRowActionLabel?.(row.original) ?? "행 액션 열기"}
                  </span>
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="z-50 w-44">
                {rowActions}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
      enableSorting: false,
      enableHiding: false,
      size: actionColumnSize ?? (renderActionCell ? 320 : 56),
    };

    const columnsWithSelection = enableRowSelection
      ? [selectionColumn, ...columns]
      : columns;

    return renderRowActions || renderActionCell
      ? [...columnsWithSelection, actionColumn]
      : columnsWithSelection;
  }, [
    actionColumnSize,
    columns,
    enableRowSelection,
    renderActionCell,
    renderRowActions,
    getRowActionLabel,
    isRowActionDisabled,
    renderSelectionHeader,
  ]);

  const table = useReactTable({
    data,
    columns: displayColumns,
    state: {
      sorting,
      rowSelection,
    },
    enableRowSelection,
    enableMultiSort: false,
    onSortingChange,
    onRowSelectionChange,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    // 제어형 목록은 페이지가 요청한 정렬 결과를 그대로 표시한다.
    // 비제어형 표에서만 현재 브라우저의 행을 정렬한다.
    manualSorting: isExternallySorted,
    ...(!isExternallySorted ? { getSortedRowModel: getSortedRowModel() } : {}),
    ...(showPagination
      ? { getPaginationRowModel: getPaginationRowModel() }
      : {}),
  });

  const selectedRowIdsKey = React.useMemo(
    () =>
      Object.entries(rowSelection)
        .filter(([, selected]) => selected)
        .map(([rowId]) => rowId)
        .sort()
        .join(","),
    [rowSelection],
  );
  const dataRef = React.useRef(data);
  const getRowIdRef = React.useRef(getRowId);
  const onSelectedRowsChangeRef = React.useRef(onSelectedRowsChange);
  const lastReportedSelectionKeyRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    dataRef.current = data;
    getRowIdRef.current = getRowId;
    onSelectedRowsChangeRef.current = onSelectedRowsChange;
  }, [data, getRowId, onSelectedRowsChange]);

  React.useEffect(() => {
    if (lastReportedSelectionKeyRef.current === selectedRowIdsKey) return;

    lastReportedSelectionKeyRef.current = selectedRowIdsKey;
    const currentData = dataRef.current;
    const currentGetRowId = getRowIdRef.current;
    onSelectedRowsChangeRef.current?.(
      currentData.filter((row, index) =>
        Boolean(rowSelection[currentGetRowId?.(row, index) ?? String(index)]),
      ),
    );
  }, [rowSelection, selectedRowIdsKey]);

  React.useEffect(() => {
    if (controlledRowSelection === undefined) {
      setLocalRowSelection({});
    }
  }, [controlledRowSelection, data]);

  React.useEffect(() => {
    if (controlledSorting === undefined) {
      setLocalSorting([]);
    }
  }, [controlledSorting, resetSortingKey]);

  return (
    <div className="min-w-0 max-w-full">
      <div className={tableContainerClassName}>
        <Table className={tableClassName ?? "max-md:min-w-max"}>
          {showHeader && <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    aria-sort={
                      header.column.getIsSorted() === "asc"
                        ? "ascending"
                        : header.column.getIsSorted() === "desc"
                          ? "descending"
                          : undefined
                    }
                    style={{
                      width: header.getSize()
                        ? `${header.getSize()}px`
                        : undefined,
                    }}
                    className={
                      header.column.id === "actions" ? "text-center" : ""
                    }
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>}

          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => renderRow ? renderRow(row.original) : (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                  className="hover:bg-muted/40 h-12"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={
                        cell.column.id === "actions"
                          ? "h-12 px-3 py-0 text-center max-md:whitespace-nowrap md:px-4"
                          : "h-12 px-3 py-0 max-md:whitespace-nowrap md:px-4"
                      }
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={displayColumns.length}
                  className="text-muted-foreground h-24 text-center text-sm"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {showPagination && (
        <div className="pt-4">
          <OffsetPagination
            currentPage={table.getState().pagination.pageIndex}
            totalPages={table.getPageCount()}
            totalElements={table.getPrePaginationRowModel().rows.length}
            pageSize={table.getState().pagination.pageSize}
            onPageChange={table.setPageIndex}
          />
        </div>
      )}
    </div>
  );
}
