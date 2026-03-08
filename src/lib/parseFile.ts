import * as XLSX from "xlsx";

export interface ParseResult {
  rows: Record<string, unknown>[];
  columns: { name: string; type: "string" | "number" | "date" | "boolean" }[];
  rowCount: number;
  columnCount: number;
}

function detectType(values: unknown[]): "string" | "number" | "date" | "boolean" {
  const sample = values.filter((v) => v != null && v !== "").slice(0, 50);
  if (sample.length === 0) return "string";

  const numCount = sample.filter((v) => !isNaN(Number(v))).length;
  if (numCount / sample.length > 0.8) return "number";

  const boolCount = sample.filter((v) => typeof v === "boolean" || v === "true" || v === "false").length;
  if (boolCount / sample.length > 0.8) return "boolean";

  const dateCount = sample.filter((v) => {
    const d = new Date(String(v));
    return !isNaN(d.getTime()) && String(v).length > 4;
  }).length;
  if (dateCount / sample.length > 0.6) return "date";

  return "string";
}

export async function parseFile(file: File): Promise<ParseResult> {
  const ext = file.name.split(".").pop()?.toLowerCase();

  if (ext === "json") {
    const text = await file.text();
    const json = JSON.parse(text);
    const rows: Record<string, unknown>[] = Array.isArray(json) ? json : [json];
    const colNames = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const columns = colNames.map((name) => ({
      name,
      type: detectType(rows.map((r) => r[name])),
    }));
    return { rows, columns, rowCount: rows.length, columnCount: columns.length };
  }

  // CSV or Excel
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { defval: "" });

  if (rows.length === 0) {
    return { rows: [], columns: [], rowCount: 0, columnCount: 0 };
  }

  const colNames = Object.keys(rows[0]);
  const columns = colNames.map((name) => ({
    name,
    type: detectType(rows.map((r) => r[name])),
  }));

  return { rows, columns, rowCount: rows.length, columnCount: columns.length };
}

export function generateSummary(result: ParseResult) {
  const summary: Record<string, unknown> = {};

  for (const col of result.columns) {
    const values = result.rows.map((r) => r[col.name]).filter((v) => v != null && v !== "");
    if (col.type === "number") {
      const nums = values.map(Number).filter((n) => !isNaN(n));
      summary[col.name] = {
        type: "number",
        min: Math.min(...nums),
        max: Math.max(...nums),
        avg: nums.reduce((a, b) => a + b, 0) / nums.length,
        sum: nums.reduce((a, b) => a + b, 0),
        count: nums.length,
      };
    } else if (col.type === "date") {
      const dates = values.map((v) => new Date(String(v))).filter((d) => !isNaN(d.getTime()));
      summary[col.name] = {
        type: "date",
        min: dates.length ? new Date(Math.min(...dates.map((d) => d.getTime()))).toISOString() : null,
        max: dates.length ? new Date(Math.max(...dates.map((d) => d.getTime()))).toISOString() : null,
        count: dates.length,
      };
    } else {
      const unique = [...new Set(values.map(String))];
      summary[col.name] = {
        type: col.type,
        uniqueCount: unique.length,
        topValues: unique.slice(0, 10),
        count: values.length,
      };
    }
  }

  return summary;
}
