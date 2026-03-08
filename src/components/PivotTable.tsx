import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TableProperties } from "lucide-react";

interface ColumnMeta { name: string; type: string; }

type AggFn = "sum" | "count" | "avg" | "min" | "max";

interface Props {
  rows: Record<string, unknown>[];
  columns: ColumnMeta[];
}

const aggregate = (values: number[], fn: AggFn): number => {
  if (values.length === 0) return 0;
  switch (fn) {
    case "sum": return values.reduce((a, b) => a + b, 0);
    case "count": return values.length;
    case "avg": return values.reduce((a, b) => a + b, 0) / values.length;
    case "min": return Math.min(...values);
    case "max": return Math.max(...values);
  }
};

const PivotTable = ({ rows, columns }: Props) => {
  const numericCols = columns.filter((c) => c.type === "number");
  const categoricalCols = columns.filter((c) => c.type === "string");

  const [rowField, setRowField] = useState(categoricalCols[0]?.name || "");
  const [colField, setColField] = useState(categoricalCols[1]?.name || categoricalCols[0]?.name || "");
  const [valueField, setValueField] = useState(numericCols[0]?.name || "");
  const [aggFn, setAggFn] = useState<AggFn>("sum");

  const pivotData = useMemo(() => {
    if (!rowField || !colField || !valueField) return { rowKeys: [], colKeys: [], cells: {} as Record<string, Record<string, number>>, rowTotals: {} as Record<string, number>, colTotals: {} as Record<string, number>, grandTotal: 0 };

    const rowSet = new Set<string>();
    const colSet = new Set<string>();
    const cellValues: Record<string, Record<string, number[]>> = {};

    rows.forEach((r) => {
      const rk = String(r[rowField] ?? "Other");
      const ck = String(r[colField] ?? "Other");
      const val = Number(r[valueField] || 0);
      rowSet.add(rk);
      colSet.add(ck);
      if (!cellValues[rk]) cellValues[rk] = {};
      if (!cellValues[rk][ck]) cellValues[rk][ck] = [];
      cellValues[rk][ck].push(val);
    });

    const rowKeys = [...rowSet].sort().slice(0, 25);
    const colKeys = [...colSet].sort().slice(0, 15);

    const cells: Record<string, Record<string, number>> = {};
    const rowTotals: Record<string, number> = {};
    const colTotals: Record<string, number> = {};
    let grandTotal = 0;

    rowKeys.forEach((rk) => {
      cells[rk] = {};
      let rowSum: number[] = [];
      colKeys.forEach((ck) => {
        const vals = cellValues[rk]?.[ck] || [];
        const result = aggregate(vals, aggFn);
        cells[rk][ck] = result;
        rowSum.push(...vals);
        if (!colTotals[ck]) colTotals[ck] = 0;
        colTotals[ck] += result;
      });
      rowTotals[rk] = aggregate(rowSum, aggFn);
      grandTotal += rowTotals[rk];
    });

    return { rowKeys, colKeys, cells, rowTotals, colTotals, grandTotal };
  }, [rows, rowField, colField, valueField, aggFn]);

  if (categoricalCols.length === 0 || numericCols.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">
          <TableProperties className="h-12 w-12 mx-auto mb-3" />
          <p>Pivot table requires at least one categorical and one numeric column.</p>
        </CardContent>
      </Card>
    );
  }

  const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground font-medium">Rows:</span>
          <Select value={rowField} onValueChange={setRowField}>
            <SelectTrigger className="w-full sm:w-[150px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {categoricalCols.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground font-medium">Cols:</span>
          <Select value={colField} onValueChange={setColField}>
            <SelectTrigger className="w-full sm:w-[150px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {categoricalCols.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground font-medium">Values:</span>
          <Select value={valueField} onValueChange={setValueField}>
            <SelectTrigger className="w-full sm:w-[150px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {numericCols.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground font-medium">Agg:</span>
          <Select value={aggFn} onValueChange={(v) => setAggFn(v as AggFn)}>
            <SelectTrigger className="w-full sm:w-[100px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["sum", "count", "avg", "min", "max"] as AggFn[]).map((fn) => (
                <SelectItem key={fn} value={fn}>{fn.toUpperCase()}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Pivot grid */}
      <Card>
        <CardContent className="p-0 overflow-auto max-h-[500px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 bg-card z-10 font-bold">{rowField} \ {colField}</TableHead>
                {pivotData.colKeys.map((ck) => (
                  <TableHead key={ck} className="text-right text-xs whitespace-nowrap">{ck}</TableHead>
                ))}
                <TableHead className="text-right font-bold text-xs">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pivotData.rowKeys.map((rk) => (
                <TableRow key={rk}>
                  <TableCell className="sticky left-0 bg-card z-10 font-medium text-xs">{rk}</TableCell>
                  {pivotData.colKeys.map((ck) => (
                    <TableCell key={ck} className="text-right text-xs tabular-nums">
                      {fmt(pivotData.cells[rk]?.[ck] || 0)}
                    </TableCell>
                  ))}
                  <TableCell className="text-right font-bold text-xs tabular-nums bg-muted/30">
                    {fmt(pivotData.rowTotals[rk] || 0)}
                  </TableCell>
                </TableRow>
              ))}
              {/* Totals row */}
              <TableRow className="bg-muted/30 font-bold">
                <TableCell className="sticky left-0 bg-muted/50 z-10 text-xs">Total</TableCell>
                {pivotData.colKeys.map((ck) => (
                  <TableCell key={ck} className="text-right text-xs tabular-nums">
                    {fmt(pivotData.colTotals[ck] || 0)}
                  </TableCell>
                ))}
                <TableCell className="text-right text-xs tabular-nums">{fmt(pivotData.grandTotal)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default PivotTable;
