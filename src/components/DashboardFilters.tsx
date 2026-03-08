import { useState, useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Filter, X } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface ColumnMeta {
  name: string;
  type: string;
}

export interface FilterValues {
  [key: string]: string | Date | undefined;
}

export function DashboardFilters({
  filters,
  setFilters,
}: {
  filters: FilterValues;
  setFilters: (f: FilterValues) => void;
}) {
  const { currentDataset, parsedRows } = useData();
  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];

  const categoricalCols = columns.filter((c) => c.type === "string");
  const dateCols = columns.filter((c) => c.type === "date");

  const uniqueValues = useMemo(() => {
    const result: Record<string, string[]> = {};
    for (const col of categoricalCols) {
      const vals = [...new Set(parsedRows.map((r) => String(r[col.name] ?? "")).filter(Boolean))];
      result[col.name] = vals.slice(0, 50);
    }
    return result;
  }, [categoricalCols, parsedRows]);

  const clearFilters = () => setFilters({});

  const hasFilters = Object.values(filters).some((v) => v != null);

  return (
    <div className="flex items-center gap-2 sm:gap-3 flex-wrap p-3 sm:p-4 bg-card rounded-lg border border-border">
      <Filter className="h-4 w-4 text-muted-foreground flex-shrink-0" />
      <span className="text-xs sm:text-sm font-medium text-muted-foreground">Filters:</span>

      {categoricalCols.slice(0, 4).map((col) => (
        <Select
          key={col.name}
          value={(filters[col.name] as string) || "all"}
          onValueChange={(v) => setFilters({ ...filters, [col.name]: v === "all" ? undefined : v })}
        >
          <SelectTrigger className="w-[120px] sm:w-[160px] h-8 text-xs">
            <SelectValue placeholder={col.name} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All {col.name}</SelectItem>
            {(uniqueValues[col.name] || []).map((val) => (
              <SelectItem key={val} value={val}>
                {val}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}

      {dateCols.slice(0, 2).map((col) => (
        <Popover key={col.name}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1">
              <CalendarIcon className="h-3 w-3" />
              {filters[col.name] ? format(filters[col.name] as Date, "PP") : col.name}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={filters[col.name] as Date | undefined}
              onSelect={(d) => setFilters({ ...filters, [col.name]: d || undefined })}
              className={cn("p-3 pointer-events-auto")}
            />
          </PopoverContent>
        </Popover>
      ))}

      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs gap-1">
          <X className="h-3 w-3" /> Clear
        </Button>
      )}
    </div>
  );
}

export function applyFilters(rows: Record<string, unknown>[], filters: FilterValues): Record<string, unknown>[] {
  return rows.filter((row) => {
    for (const [key, val] of Object.entries(filters)) {
      if (val == null) continue;
      if (val instanceof Date) {
        const rowDate = new Date(String(row[key]));
        if (rowDate.toDateString() !== val.toDateString()) return false;
      } else {
        if (String(row[key]) !== val) return false;
      }
    }
    return true;
  });
}
