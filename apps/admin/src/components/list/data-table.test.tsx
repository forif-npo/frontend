/** @jest-environment jsdom */
import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { useState } from "react";
import { DataTable } from "./data-table";
import { SortableHeader } from "./sortable-header";

type Row = {
  id: number;
  name: string;
  canEdit: boolean;
};

const rows: Row[] = [
  { id: 1, name: "내 정보", canEdit: true },
  { id: 2, name: "다른 운영진", canEdit: false },
];

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "이름" }];

const sortableColumns: ColumnDef<Row>[] = [
  {
    accessorKey: "id",
    header: ({ column }) => <SortableHeader column={column}>번호</SortableHeader>,
  },
  {
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column}>이름</SortableHeader>,
  },
];

describe("DataTable", () => {
  it("빈 목록의 기본 문구와 화면별 문구에 같은 빈 행 스타일을 적용한다", () => {
    const table = render(<DataTable columns={columns} data={[]} showPagination={false} />);
    const emptyCell = screen.getByRole("cell", { name: "결과가 없습니다." });
    expect(emptyCell.className).toContain("text-muted-foreground");
    expect(emptyCell.className).toContain("text-sm");

    table.rerender(
      <DataTable
        columns={columns}
        data={[]}
        showPagination={false}
        emptyMessage="등록된 항목이 없습니다."
      />,
    );
    expect(screen.getByRole("cell", { name: "등록된 항목이 없습니다." }).className)
      .toBe(emptyCell.className);
  });

  it("서버 정렬 상태를 받으면 전달된 행 순서를 그대로 표시한다", () => {
    const serverRows = [
      { id: 1, name: "나중 이름", canEdit: false },
      { id: 2, name: "먼저 이름", canEdit: false },
    ];
    render(
      <DataTable
        columns={sortableColumns}
        data={serverRows}
        showPagination={false}
        sorting={[{ id: "name", desc: false }]}
        onSortingChange={() => undefined}
      />,
    );

    const tableRows = within(screen.getByRole("table")).getAllByRole("row");
    expect(tableRows[1].textContent).toContain("나중 이름");
    expect(tableRows[2].textContent).toContain("먼저 이름");
  });

  it("기본 페이지네이션도 공통 목록 형식으로 표시하고 다음 페이지로 이동한다", () => {
    const pageRows = Array.from({ length: 12 }, (_, index) => ({
      id: index + 1,
      name: `항목 ${index + 1}`,
      canEdit: false,
    }));
    render(<DataTable columns={columns} data={pageRows} />);

    expect(screen.getByText(/총 12건/).textContent).toContain("1-10");
    expect(screen.getByText("1 / 2")).toBeTruthy();
    expect(screen.queryByRole("cell", { name: "항목 11" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "다음" }));

    expect(screen.getByText(/총 12건/).textContent).toContain("11-12");
    expect(screen.getByRole("cell", { name: "항목 11" })).toBeTruthy();
  });

  it("행별 액션이 없으면 해당 행의 액션 메뉴를 렌더링하지 않는다", () => {
    render(
      <DataTable
        columns={columns}
        data={rows}
        showPagination={false}
        renderRowActions={(row) =>
          row.canEdit ? <button type="button">수정</button> : null
        }
      />,
    );

    expect(
      screen.getAllByRole("button", { name: "행 액션 열기" }),
    ).toHaveLength(1);
  });

  it("행 선택을 부모에게 전달하고 반복 상태 갱신 없이 화면을 유지한다", () => {
    function SelectionHarness() {
      const [selectedRows, setSelectedRows] = useState<Row[]>([]);

      return (
        <>
          <output>{selectedRows.length}</output>
          <DataTable
            columns={columns}
            data={rows}
            showPagination={false}
            enableRowSelection
            getRowId={(row) => String(row.id)}
            onSelectedRowsChange={setSelectedRows}
          />
        </>
      );
    }

    render(<SelectionHarness />);

    expect(screen.getByRole("status").textContent).toBe("0");

    fireEvent.click(screen.getAllByRole("checkbox", { name: "행 선택" })[0]);

    expect(screen.getByRole("status").textContent).toBe("1");
  });

  it("정렬 상태를 열 헤더의 접근성 속성으로 노출한다", () => {
    const renderTable = (sorting: SortingState) => (
      <DataTable
        columns={columns}
        data={rows}
        showPagination={false}
        sorting={sorting}
        onSortingChange={() => undefined}
      />
    );
    const { rerender } = render(renderTable([{ id: "name", desc: false }]));

    expect(
      screen.getByRole("columnheader", { name: "이름" }).getAttribute("aria-sort"),
    ).toBe("ascending");

    rerender(renderTable([{ id: "name", desc: true }]));

    expect(
      screen.getByRole("columnheader", { name: "이름" }).getAttribute("aria-sort"),
    ).toBe("descending");

    rerender(renderTable([]));

    expect(
      screen.getByRole("columnheader", { name: "이름" }).hasAttribute("aria-sort"),
    ).toBe(false);
  });

  it("새 열을 정렬하면 이전 열의 정렬을 해제한다", () => {
    render(<DataTable columns={sortableColumns} data={rows} showPagination={false} />);

    fireEvent.click(screen.getByRole("button", { name: "이름" }));
    fireEvent.click(screen.getByRole("button", { name: "번호" }));

    expect(
      screen.getByRole("columnheader", { name: "이름" }).hasAttribute("aria-sort"),
    ).toBe(false);
    expect(
      screen.getByRole("columnheader", { name: "번호" }).getAttribute("aria-sort"),
    ).toBe("ascending");
  });
});
