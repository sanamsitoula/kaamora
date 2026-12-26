import { type ColumnDef, type RowData, tableFeatures, useTable } from "@tanstack/react-table";

/** The API sorts, filters and pages, so the table needs no optional features. */
const features = tableFeatures({});

export type Columns<Row extends RowData> = ColumnDef<typeof features, Row>[];

/** A dense table. On a narrow screen it scrolls sideways inside its own box. */
export function DataTable<Row extends { id: number }>({
  caption,
  columns,
  rows,
}: {
  caption: string;
  /** Define outside the component, or memoise. */
  columns: Columns<Row>;
  rows: Row[];
}) {
  const table = useTable({ features, columns, data: rows, getRowId: (row) => String(row.id) });
  return (
    <div
      role="region"
      aria-label={caption}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- lets the keyboard scroll it
      tabIndex={0}
      className="overflow-x-auto rounded-ticket border border-line bg-surface"
    >
      <table className="w-full border-collapse text-left text-sm tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id} className="border-b-2 border-line">
              {group.headers.map((header) => (
                <th key={header.id} scope="col" className="px-3 py-2 font-semibold whitespace-nowrap text-ink-muted">
                  <table.FlexRender header={header} />
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="border-b border-line last:border-0 hover:bg-background">
              {row.getAllCells().map((cell) => (
                <td key={cell.id} className="px-3 py-2 align-top">
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
