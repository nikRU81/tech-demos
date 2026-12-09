"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  EXPORT_PREVIEW_COLUMNS,
  type ExportPreviewRow,
} from "@/features/export/export-preview";

type Props = {
  rows: ExportPreviewRow[];
};

export function ExportPreviewTable({ rows }: Props) {
  return (
    <div className="max-h-72 overflow-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {EXPORT_PREVIEW_COLUMNS.map((col) => (
              <TableHead key={col.key} className="whitespace-nowrap text-xs">
                {col.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.opNo}>
              {EXPORT_PREVIEW_COLUMNS.map((col) => (
                <TableCell
                  key={col.key}
                  className="max-w-[12rem] text-xs align-top whitespace-normal"
                >
                  {row[col.key]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}