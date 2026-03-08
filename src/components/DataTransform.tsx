import { useState, useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Calculator, Layers, Plus, Trash2, Download } from "lucide-react";

interface ColumnMeta { name: string; type: string; }

type AggFn = "sum" | "count" | "avg" | "min" | "max" | "count_distinct";

interface GroupByConfig {
  groupCols: string[];
  aggCol: string;
  aggFn: AggFn;
}

interface CalcColumn {
  name: string;
  formula: string; // simple expression: col1 + col2, col1 * 100, etc.
}

const aggregate = (vals: number[], fn: AggFn): number => {
  if (fn === "count") return vals.length;
  if (fn === "count_distinct") return new Set(vals).size;
  const nums = vals.filter((n) => !isNaN(n));
  if (!nums.length) return 0;
  switch (fn) {
    case "sum": return nums.reduce((a, b) => a + b, 0);
    case "avg": return nums.reduce((a, b) => a + b, 0) / nums.length;
    case "min": return Math.min(...nums);
    case "max": return Math.max(...nums);
    default: return 0;
  }
};

const DataTransform = () => {
  const { currentDataset, parsedRows } = useData();
  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];
  const numericCols = columns.filter((c) => c.type === "number");
  const categoricalCols = columns.filter((c) => c.type === "string");

  const [mode, setMode] = useState<"groupby" | "calculated">("groupby");

  // Group By state
  const [groupConfig, setGroupConfig] = useState<GroupByConfig>({
    groupCols: [categoricalCols[0]?.name || ""],
    aggCol: numericCols[0]?.name || "",
    aggFn: "sum",
  });

  // Calculated columns state
  const [calcColumns, setCalcColumns] = useState<CalcColumn[]>([]);
  const [newCalcName, setNewCalcName] = useState("");
  const [newCalcFormula, setNewCalcFormula] = useState("");

  // Group By results
  const groupByResults = useMemo(() => {
    if (mode !== "groupby" || !groupConfig.groupCols[0] || !groupConfig.aggCol) return [];
    const groups: Record<string, number[]> = {};
    parsedRows.forEach((r) => {
      const key = groupConfig.groupCols.map((c) => String(r[c] ?? "Other")).join(" | ");
      if (!groups[key]) groups[key] = [];
      groups[key].push(Number(r[groupConfig.aggCol] || 0));
    });
    return Object.entries(groups)
      .map(([key, vals]) => ({
        group: key,
        result: aggregate(vals, groupConfig.aggFn),
        count: vals.length,
      }))
      .sort((a, b) => b.result - a.result);
  }, [parsedRows, groupConfig, mode]);

  // Calculated column results
  const calcResults = useMemo(() => {
    if (mode !== "calculated" || calcColumns.length === 0) return [];
    return parsedRows.slice(0, 100).map((row) => {
      const newRow: Record<string, unknown> = { ...row };
      calcColumns.forEach((calc) => {
        try {
          // Simple formula evaluation: replace column names with values
          let expr = calc.formula;
          columns.forEach((col) => {
            const regex = new RegExp(`\\b${col.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g");
            expr = expr.replace(regex, String(Number(row[col.name] || 0)));
          });
          // Safe eval for basic math
          const result = Function(`"use strict"; return (${expr})`)();
          newRow[calc.name] = typeof result === "number" && !isNaN(result) ? Number(result.toFixed(4)) : "Error";
        } catch {
          newRow[calc.name] = "Error";
        }
      });
      return newRow;
    });
  }, [parsedRows, calcColumns, columns, mode]);

  const addCalcColumn = () => {
    if (!newCalcName.trim() || !newCalcFormula.trim()) return;
    setCalcColumns([...calcColumns, { name: newCalcName.trim(), formula: newCalcFormula.trim() }]);
    setNewCalcName("");
    setNewCalcFormula("");
  };

  const addGroupCol = () => {
    const available = categoricalCols.find((c) => !groupConfig.groupCols.includes(c.name));
    if (available) {
      setGroupConfig({ ...groupConfig, groupCols: [...groupConfig.groupCols, available.name] });
    }
  };

  const exportResults = () => {
    let csv = "";
    if (mode === "groupby") {
      csv = `Group,${groupConfig.aggFn.toUpperCase()}(${groupConfig.aggCol}),Count\n`;
      csv += groupByResults.map((r) => `"${r.group}",${r.result},${r.count}`).join("\n");
    } else {
      const allCols = [...columns.map((c) => c.name), ...calcColumns.map((c) => c.name)];
      csv = allCols.join(",") + "\n";
      csv += calcResults.map((r) => allCols.map((c) => `"${String(r[c] ?? "")}"`).join(",")).join("\n");
    }
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transform_${mode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="flex gap-2">
        <Button
          variant={mode === "groupby" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("groupby")}
          className="gap-1.5 text-xs"
        >
          <Layers className="h-3.5 w-3.5" /> Group & Aggregate
        </Button>
        <Button
          variant={mode === "calculated" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("calculated")}
          className="gap-1.5 text-xs"
        >
          <Calculator className="h-3.5 w-3.5" /> Calculated Columns
        </Button>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={exportResults} className="gap-1.5 text-xs">
          <Download className="h-3.5 w-3.5" /> Export
        </Button>
      </div>

      {mode === "groupby" && (
        <>
          {/* Group By Controls */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-display">Group By Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs text-muted-foreground font-medium">Group by:</span>
                {groupConfig.groupCols.map((gc, i) => (
                  <div key={i} className="flex items-center gap-1">
                    <Select value={gc} onValueChange={(v) => {
                      const updated = [...groupConfig.groupCols];
                      updated[i] = v;
                      setGroupConfig({ ...groupConfig, groupCols: updated });
                    }}>
                      <SelectTrigger className="w-[130px] h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{categoricalCols.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                    {groupConfig.groupCols.length > 1 && (
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => {
                        setGroupConfig({ ...groupConfig, groupCols: groupConfig.groupCols.filter((_, j) => j !== i) });
                      }}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
                {categoricalCols.length > groupConfig.groupCols.length && (
                  <Button variant="ghost" size="sm" onClick={addGroupCol} className="text-xs h-7">
                    <Plus className="h-3 w-3 mr-1" /> Add
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs text-muted-foreground font-medium">Aggregate:</span>
                <Select value={groupConfig.aggFn} onValueChange={(v) => setGroupConfig({ ...groupConfig, aggFn: v as AggFn })}>
                  <SelectTrigger className="w-[120px] h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["sum", "count", "avg", "min", "max", "count_distinct"] as AggFn[]).map((fn) => (
                      <SelectItem key={fn} value={fn}>{fn.toUpperCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-xs text-muted-foreground">of</span>
                <Select value={groupConfig.aggCol} onValueChange={(v) => setGroupConfig({ ...groupConfig, aggCol: v })}>
                  <SelectTrigger className="w-[130px] h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{numericCols.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Results */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-display flex items-center gap-2">
                Results <Badge variant="secondary" className="text-xs">{groupByResults.length} groups</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-auto max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Group</TableHead>
                    <TableHead className="text-xs text-right">{groupConfig.aggFn.toUpperCase()}({groupConfig.aggCol})</TableHead>
                    <TableHead className="text-xs text-right">Count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {groupByResults.slice(0, 100).map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs font-medium">{r.group}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{r.result.toLocaleString(undefined, { maximumFractionDigits: 2 })}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{r.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {mode === "calculated" && (
        <>
          {/* Add Calculated Column */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-display">Add Calculated Column</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <Input value={newCalcName} onChange={(e) => setNewCalcName(e.target.value)} placeholder="Column name" className="h-8 text-xs sm:w-[160px]" />
                <Input value={newCalcFormula} onChange={(e) => setNewCalcFormula(e.target.value)} placeholder="Formula: e.g. price * quantity" className="h-8 text-xs flex-1" />
                <Button size="sm" onClick={addCalcColumn} className="text-xs h-8" disabled={!newCalcName.trim() || !newCalcFormula.trim()}>
                  <Plus className="h-3 w-3 mr-1" /> Add
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground">
                Use column names in formulas. Supports: +, -, *, /, Math.round(), Math.abs(), etc. Available columns: {numericCols.map((c) => c.name).join(", ")}
              </p>
              {calcColumns.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {calcColumns.map((c, i) => (
                    <Badge key={i} variant="secondary" className="gap-1 text-xs">
                      {c.name} = {c.formula}
                      <button onClick={() => setCalcColumns(calcColumns.filter((_, j) => j !== i))}>
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Preview */}
          {calcResults.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-display">Preview (first 100 rows)</CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-auto max-h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {columns.slice(0, 5).map((c) => <TableHead key={c.name} className="text-xs">{c.name}</TableHead>)}
                      {calcColumns.map((c) => (
                        <TableHead key={c.name} className="text-xs bg-primary/10 text-primary font-bold">{c.name}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {calcResults.map((r, i) => (
                      <TableRow key={i}>
                        {columns.slice(0, 5).map((c) => <TableCell key={c.name} className="text-xs truncate max-w-[120px]">{String(r[c.name] ?? "")}</TableCell>)}
                        {calcColumns.map((c) => (
                          <TableCell key={c.name} className="text-xs tabular-nums bg-primary/5 font-medium">
                            {String(r[c.name] ?? "")}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default DataTransform;
