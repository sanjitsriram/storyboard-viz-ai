import { useState, useEffect, useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Merge, Download, Loader2, Database, ArrowRight } from "lucide-react";
import { Tables } from "@/integrations/supabase/types";
import { useToast } from "@/hooks/use-toast";

type Dataset = Tables<"datasets">;
interface ColumnMeta { name: string; type: string; }
type JoinType = "inner" | "left" | "right" | "full";

const JOIN_DESCRIPTIONS: Record<JoinType, string> = {
  inner: "Only rows matching in both datasets",
  left: "All rows from current + matching from second",
  right: "All rows from second + matching from current",
  full: "All rows from both datasets",
};

const DataMerge = () => {
  const { currentDataset, parsedRows, setCurrentDataset, setParsedRows } = useData();
  const { user } = useAuth();
  const { toast } = useToast();

  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(false);
  const [secondDatasetId, setSecondDatasetId] = useState("");
  const [secondRows, setSecondRows] = useState<Record<string, unknown>[]>([]);
  const [secondColumns, setSecondColumns] = useState<ColumnMeta[]>([]);

  const [leftKey, setLeftKey] = useState("");
  const [rightKey, setRightKey] = useState("");
  const [joinType, setJoinType] = useState<JoinType>("inner");
  const [merged, setMerged] = useState<Record<string, unknown>[] | null>(null);

  const leftColumns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];

  // Load user's other datasets
  useEffect(() => {
    if (!user) return;
    supabase
      .from("datasets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data) setDatasets(data.filter((d) => d.id !== currentDataset?.id));
      });
  }, [user, currentDataset?.id]);

  // Load second dataset when selected
  useEffect(() => {
    if (!secondDatasetId) {
      setSecondRows([]);
      setSecondColumns([]);
      setRightKey("");
      setMerged(null);
      return;
    }
    setLoading(true);
    const ds = datasets.find((d) => d.id === secondDatasetId);
    if (ds) {
      setSecondRows((ds.parsed_data as Record<string, unknown>[]) || []);
      setSecondColumns((ds.columns as unknown as ColumnMeta[]) || []);
    }
    setLoading(false);
  }, [secondDatasetId, datasets]);

  // Auto-match columns by name
  useEffect(() => {
    if (!leftColumns.length || !secondColumns.length) return;
    const match = leftColumns.find((lc) =>
      secondColumns.some((rc) => rc.name.toLowerCase() === lc.name.toLowerCase())
    );
    if (match) {
      setLeftKey(match.name);
      const rMatch = secondColumns.find((rc) => rc.name.toLowerCase() === match.name.toLowerCase());
      if (rMatch) setRightKey(rMatch.name);
    }
  }, [leftColumns, secondColumns]);

  const performJoin = () => {
    if (!leftKey || !rightKey) {
      toast({ title: "Select join keys", description: "Pick a matching column from each dataset.", variant: "destructive" });
      return;
    }

    const rightIndex = new Map<string, Record<string, unknown>[]>();
    secondRows.forEach((r) => {
      const key = String(r[rightKey] ?? "").toLowerCase();
      if (!rightIndex.has(key)) rightIndex.set(key, []);
      rightIndex.get(key)!.push(r);
    });

    const leftUsed = new Set<string>();
    const rightUsedKeys = new Set<string>();
    const result: Record<string, unknown>[] = [];

    // Prefix right columns that conflict with left
    const rightColNames = secondColumns.map((c) => c.name);
    const leftColNames = leftColumns.map((c) => c.name);
    const prefixRight = (col: string) =>
      leftColNames.includes(col) && col !== rightKey ? `${col}_right` : col;

    const mergeRow = (left: Record<string, unknown> | null, right: Record<string, unknown> | null) => {
      const row: Record<string, unknown> = {};
      if (left) leftColNames.forEach((c) => { row[c] = left[c]; });
      else leftColNames.forEach((c) => { row[c] = null; });
      if (right) rightColNames.forEach((c) => { row[prefixRight(c)] = right[c]; });
      else rightColNames.forEach((c) => { row[prefixRight(c)] = null; });
      return row;
    };

    // Process left rows
    parsedRows.forEach((leftRow) => {
      const key = String(leftRow[leftKey] ?? "").toLowerCase();
      leftUsed.add(key);
      const matches = rightIndex.get(key);
      if (matches && matches.length > 0) {
        rightUsedKeys.add(key);
        matches.forEach((rightRow) => result.push(mergeRow(leftRow, rightRow)));
      } else if (joinType === "left" || joinType === "full") {
        result.push(mergeRow(leftRow, null));
      }
    });

    // Process unmatched right rows
    if (joinType === "right" || joinType === "full") {
      secondRows.forEach((rightRow) => {
        const key = String(rightRow[rightKey] ?? "").toLowerCase();
        if (!rightUsedKeys.has(key)) {
          result.push(mergeRow(null, rightRow));
        }
      });
    }

    // Inner: already handled (only matched)
    setMerged(result);
    toast({
      title: "Merge complete!",
      description: `${result.length} rows in merged result (${joinType.toUpperCase()} JOIN)`,
    });
  };

  const mergedColumns = useMemo(() => {
    if (!merged || merged.length === 0) return [];
    return Object.keys(merged[0]);
  }, [merged]);

  const applyMerged = async () => {
    if (!merged || !currentDataset || !user) return;
    const cols = mergedColumns.map((name) => {
      const vals = merged.slice(0, 50).map((r) => r[name]);
      const numCount = vals.filter((v) => v != null && !isNaN(Number(v))).length;
      return { name, type: numCount / Math.max(vals.length, 1) > 0.7 ? "number" : "string" };
    });

    const { data, error } = await supabase
      .from("datasets")
      .insert({
        user_id: user.id,
        name: `merged_${currentDataset.name}`,
        file_path: currentDataset.file_path,
        file_type: "csv",
        row_count: merged.length,
        column_count: cols.length,
        columns: cols as any,
        parsed_data: merged.slice(0, 5000) as any,
      })
      .select()
      .single();

    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
      return;
    }
    setCurrentDataset(data);
    setParsedRows(merged);
    toast({ title: "Merged dataset saved & activated!" });
  };

  const exportMerged = () => {
    if (!merged || merged.length === 0) return;
    const cols = mergedColumns;
    let csv = cols.join(",") + "\n";
    csv += merged.map((r) => cols.map((c) => `"${String(r[c] ?? "")}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "merged_data.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const secondDataset = datasets.find((d) => d.id === secondDatasetId);

  return (
    <div className="space-y-4">
      {/* Dataset Selection */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display flex items-center gap-2">
            <Merge className="h-4 w-4" /> Merge / Join Datasets
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Visual join diagram */}
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="flex-1 w-full rounded-lg border border-border bg-muted/30 p-3 text-center">
              <Database className="h-5 w-5 mx-auto mb-1 text-primary" />
              <p className="text-xs font-medium truncate">{currentDataset?.name || "Current"}</p>
              <p className="text-[10px] text-muted-foreground">{parsedRows.length} rows · {leftColumns.length} cols</p>
            </div>
            <ArrowRight className="h-5 w-5 text-muted-foreground rotate-90 sm:rotate-0 shrink-0" />
            <div className="flex-1 w-full">
              <Select value={secondDatasetId} onValueChange={setSecondDatasetId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select second dataset..." />
                </SelectTrigger>
                <SelectContent>
                  {datasets.map((ds) => (
                    <SelectItem key={ds.id} value={ds.id}>
                      {ds.name} ({ds.row_count} rows)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {secondDataset && (
                <p className="text-[10px] text-muted-foreground mt-1">
                  {secondRows.length} rows · {secondColumns.length} cols
                </p>
              )}
            </div>
          </div>

          {datasets.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-2">
              Upload at least one more dataset to use merge/join.
            </p>
          )}

          {/* Join configuration */}
          {secondDatasetId && !loading && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                  Left Key ({currentDataset?.name})
                </label>
                <Select value={leftKey} onValueChange={setLeftKey}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Column..." /></SelectTrigger>
                  <SelectContent>
                    {leftColumns.map((c) => (
                      <SelectItem key={c.name} value={c.name}>{c.name} ({c.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                  Join Type
                </label>
                <Select value={joinType} onValueChange={(v) => setJoinType(v as JoinType)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["inner", "left", "right", "full"] as JoinType[]).map((jt) => (
                      <SelectItem key={jt} value={jt}>{jt.toUpperCase()} JOIN</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground mt-0.5">{JOIN_DESCRIPTIONS[joinType]}</p>
              </div>

              <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                  Right Key ({secondDataset?.name})
                </label>
                <Select value={rightKey} onValueChange={setRightKey}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Column..." /></SelectTrigger>
                  <SelectContent>
                    {secondColumns.map((c) => (
                      <SelectItem key={c.name} value={c.name}>{c.name} ({c.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {secondDatasetId && !loading && (
            <Button onClick={performJoin} size="sm" className="gap-1.5 text-xs" disabled={!leftKey || !rightKey}>
              <Merge className="h-3.5 w-3.5" /> Merge Datasets
            </Button>
          )}

          {loading && (
            <div className="flex items-center gap-2 text-muted-foreground text-xs py-4 justify-center">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading dataset...
            </div>
          )}
        </CardContent>
      </Card>

      {/* Merged Results */}
      {merged && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-display flex items-center gap-2">
                Merged Result <Badge variant="secondary" className="text-xs">{merged.length} rows · {mergedColumns.length} cols</Badge>
              </CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={exportMerged} className="gap-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </Button>
                <Button size="sm" onClick={applyMerged} className="gap-1.5 text-xs">
                  Save as New Dataset
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-auto max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  {mergedColumns.map((col) => (
                    <TableHead key={col} className="text-xs whitespace-nowrap">
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {merged.slice(0, 100).map((row, i) => (
                  <TableRow key={i}>
                    {mergedColumns.map((col) => (
                      <TableCell key={col} className="text-xs truncate max-w-[150px]">
                        {row[col] != null ? String(row[col]) : <span className="text-muted-foreground italic">null</span>}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default DataMerge;
