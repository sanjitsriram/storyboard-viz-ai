import { useState, useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, ArrowUpDown, ArrowUp, ArrowDown, Filter, X, Download, ChevronLeft, ChevronRight } from "lucide-react";

interface ColumnMeta { name: string; type: string; }

interface ColumnFilter {
  column: string;
  operator: string;
  value: string;
}

const OPERATORS: Record<string, { label: string; ops: { value: string; label: string }[] }> = {
  number: {
    label: "Number",
    ops: [
      { value: "eq", label: "=" },
      { value: "neq", label: "≠" },
      { value: "gt", label: ">" },
      { value: "lt", label: "<" },
      { value: "gte", label: "≥" },
      { value: "lte", label: "≤" },
    ],
  },
  string: {
    label: "Text",
    ops: [
      { value: "contains", label: "Contains" },
      { value: "eq", label: "Equals" },
      { value: "starts", label: "Starts with" },
      { value: "ends", label: "Ends with" },
    ],
  },
  date: {
    label: "Date",
    ops: [
      { value: "eq", label: "=" },
      { value: "gt", label: "After" },
      { value: "lt", label: "Before" },
    ],
  },
};

const PAGE_SIZE = 50;

const DataExplorer = () => {
  const { currentDataset, parsedRows } = useData();
  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];

  const [globalSearch, setGlobalSearch] = useState("");
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [filters, setFilters] = useState<ColumnFilter[]>([]);
  const [page, setPage] = useState(0);

  // Apply filters
  const filteredRows = useMemo(() => {
    let result = parsedRows;

    // Global search
    if (globalSearch.trim()) {
      const q = globalSearch.toLowerCase();
      result = result.filter((r) =>
        columns.some((c) => String(r[c.name] ?? "").toLowerCase().includes(q))
      );
    }

    // Column filters
    filters.forEach((f) => {
      if (!f.value.trim()) return;
      result = result.filter((r) => {
        const val = r[f.column];
        const colMeta = columns.find((c) => c.name === f.column);
        if (colMeta?.type === "number") {
          const n = Number(val);
          const target = Number(f.value);
          switch (f.operator) {
            case "eq": return n === target;
            case "neq": return n !== target;
            case "gt": return n > target;
            case "lt": return n < target;
            case "gte": return n >= target;
            case "lte": return n <= target;
          }
        } else {
          const s = String(val ?? "").toLowerCase();
          const t = f.value.toLowerCase();
          switch (f.operator) {
            case "contains": return s.includes(t);
            case "eq": return s === t;
            case "starts": return s.startsWith(t);
            case "ends": return s.endsWith(t);
            case "gt": return s > t;
            case "lt": return s < t;
          }
        }
        return true;
      });
    });

    return result;
  }, [parsedRows, globalSearch, filters, columns]);

  // Sort
  const sortedRows = useMemo(() => {
    if (!sortCol) return filteredRows;
    const col = columns.find((c) => c.name === sortCol);
    return [...filteredRows].sort((a, b) => {
      const aVal = a[sortCol];
      const bVal = b[sortCol];
      let cmp = 0;
      if (col?.type === "number") {
        cmp = Number(aVal || 0) - Number(bVal || 0);
      } else {
        cmp = String(aVal ?? "").localeCompare(String(bVal ?? ""));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filteredRows, sortCol, sortDir, columns]);

  // Paginate
  const totalPages = Math.ceil(sortedRows.length / PAGE_SIZE);
  const pagedRows = sortedRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const toggleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  };

  const addFilter = () => {
    const col = columns[0];
    if (!col) return;
    const ops = OPERATORS[col.type] || OPERATORS.string;
    setFilters([...filters, { column: col.name, operator: ops.ops[0].value, value: "" }]);
  };

  const updateFilter = (idx: number, field: keyof ColumnFilter, val: string) => {
    const updated = [...filters];
    updated[idx] = { ...updated[idx], [field]: val };
    if (field === "column") {
      const colMeta = columns.find((c) => c.name === val);
      const ops = OPERATORS[colMeta?.type || "string"] || OPERATORS.string;
      updated[idx].operator = ops.ops[0].value;
    }
    setFilters(updated);
    setPage(0);
  };

  const removeFilter = (idx: number) => setFilters(filters.filter((_, i) => i !== idx));

  const exportCSV = () => {
    const headers = columns.map((c) => c.name).join(",");
    const rows = sortedRows.map((r) => columns.map((c) => `"${String(r[c.name] ?? "").replace(/"/g, '""')}"`).join(","));
    const csv = [headers, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentDataset?.name || "export"}_filtered.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={globalSearch}
            onChange={(e) => { setGlobalSearch(e.target.value); setPage(0); }}
            placeholder="Search across all columns..."
            className="pl-8 h-9 text-sm"
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={addFilter} className="gap-1.5 text-xs">
            <Filter className="h-3.5 w-3.5" /> Add Filter
          </Button>
          <Button variant="outline" size="sm" onClick={exportCSV} className="gap-1.5 text-xs">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Active Filters */}
      {filters.length > 0 && (
        <div className="space-y-2">
          {filters.map((f, i) => {
            const colMeta = columns.find((c) => c.name === f.column);
            const ops = OPERATORS[colMeta?.type || "string"] || OPERATORS.string;
            return (
              <div key={i} className="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-muted/50 border border-border">
                <Select value={f.column} onValueChange={(v) => updateFilter(i, "column", v)}>
                  <SelectTrigger className="w-[130px] h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{columns.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={f.operator} onValueChange={(v) => updateFilter(i, "operator", v)}>
                  <SelectTrigger className="w-[100px] h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{ops.ops.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                </Select>
                <Input
                  value={f.value}
                  onChange={(e) => updateFilter(i, "value", e.target.value)}
                  placeholder="Value..."
                  className="w-[140px] h-7 text-xs"
                />
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeFilter(i)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Results info */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{sortedRows.length.toLocaleString()} rows {globalSearch || filters.length > 0 ? `(filtered from ${parsedRows.length.toLocaleString()})` : ""}</span>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-7 w-7" disabled={page === 0} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span>Page {page + 1} of {Math.max(totalPages, 1)}</span>
          <Button variant="ghost" size="icon" className="h-7 w-7" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Data Table */}
      <Card>
        <CardContent className="p-0 overflow-auto max-h-[60vh]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px] text-center text-xs">#</TableHead>
                {columns.map((col) => (
                  <TableHead
                    key={col.name}
                    className="cursor-pointer hover:bg-muted/50 whitespace-nowrap text-xs"
                    onClick={() => toggleSort(col.name)}
                  >
                    <div className="flex items-center gap-1">
                      {col.name}
                      <Badge variant="outline" className="text-[9px] px-1 py-0">{col.type === "number" ? "#" : col.type === "date" ? "📅" : "Aa"}</Badge>
                      {sortCol === col.name ? (
                        sortDir === "asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                      )}
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedRows.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="text-center text-xs text-muted-foreground">{page * PAGE_SIZE + i + 1}</TableCell>
                  {columns.map((col) => (
                    <TableCell key={col.name} className="max-w-[200px] truncate text-xs">
                      {String(row[col.name] ?? "")}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default DataExplorer;
