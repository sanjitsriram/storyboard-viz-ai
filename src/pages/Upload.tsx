import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/DataContext";
import { parseFile, generateSummary, ParseResult } from "@/lib/parseFile";
import DataPreviewCharts from "@/components/DataPreviewCharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Upload as UploadIcon, FileSpreadsheet, Clock, Trash2, BarChart3 } from "lucide-react";
import { Tables } from "@/integrations/supabase/types";
import { format } from "date-fns";

type Dataset = Tables<"datasets">;

const Upload = () => {
  const { user } = useAuth();
  const { setCurrentDataset, setParsedRows } = useData();
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [previewCols, setPreviewCols] = useState<string[]>([]);
  const [previewColumns, setPreviewColumns] = useState<ParseResult["columns"]>([]);
  const [recentDatasets, setRecentDatasets] = useState<Dataset[]>([]);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    supabase
      .from("datasets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (data) setRecentDatasets(data);
      });
  }, [user]);

  const processFile = useCallback(
    async (file: File) => {
      if (!user) return;
      const validTypes = [
        "text/csv",
        "application/json",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
      ];
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (!validTypes.includes(file.type) && !["csv", "json", "xlsx", "xls"].includes(ext || "")) {
        toast({ title: "Invalid file", description: "Upload CSV, Excel, or JSON files.", variant: "destructive" });
        return;
      }

      setUploading(true);
      try {
        const result = await parseFile(file);
        const summary = generateSummary(result);

        setPreviewRows(result.rows.slice(0, 20));
        setPreviewCols(result.columns.map((c) => c.name));
        setPreviewColumns(result.columns);

        // Upload file to storage
        const filePath = `${user.id}/${Date.now()}_${file.name}`;
        await supabase.storage.from("datasets").upload(filePath, file);

        // Save metadata
        const { data: dataset, error } = await supabase
          .from("datasets")
          .insert({
            user_id: user.id,
            name: file.name,
            file_path: filePath,
            file_type: ext || "csv",
            row_count: result.rowCount,
            column_count: result.columnCount,
            columns: result.columns as any,
            summary: summary as any,
            parsed_data: result.rows.slice(0, 5000) as any, // store first 5k rows
          })
          .select()
          .single();

        if (error) throw error;

        setCurrentDataset(dataset);
        setParsedRows(result.rows);

        toast({ title: "Data uploaded!", description: `${result.rowCount} rows, ${result.columnCount} columns` });
      } catch (err: any) {
        toast({ title: "Upload failed", description: err.message, variant: "destructive" });
      }
      setUploading(false);
    },
    [user, toast, setCurrentDataset, setParsedRows]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const openDataset = async (dataset: Dataset) => {
    setCurrentDataset(dataset);
    setParsedRows((dataset.parsed_data as Record<string, unknown>[]) || []);
    navigate("/dashboard");
  };

  const deleteDataset = async (id: string) => {
    await supabase.from("datasets").delete().eq("id", id);
    setRecentDatasets((prev) => prev.filter((d) => d.id !== id));
    toast({ title: "Dataset deleted" });
  };

  const goToDashboard = () => {
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-primary flex items-center justify-center">
            <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5 text-primary-foreground" />
          </div>
          <h1 className="text-lg sm:text-xl font-display font-bold text-foreground">DataVision</h1>
        </div>
        {previewRows.length > 0 && (
          <Button onClick={goToDashboard} size="sm" className="text-xs sm:text-sm">Go to Dashboard →</Button>
        )}
      </header>

      <div className="flex flex-col lg:flex-row flex-1 h-[calc(100vh-57px)] sm:h-[calc(100vh-65px)]">
        {/* Main upload area */}
        <div className="flex-1 p-3 sm:p-6 overflow-auto lg:flex-[3]">
          {/* Drop zone */}
          <div
            className={`border-2 border-dashed rounded-xl p-6 sm:p-12 text-center transition-colors cursor-pointer ${
              dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => document.getElementById("file-input")?.click()}
          >
            <input
              id="file-input"
              type="file"
              accept=".csv,.json,.xlsx,.xls"
              className="hidden"
              onChange={handleFileSelect}
            />
            <UploadIcon className="h-8 w-8 sm:h-12 sm:w-12 text-muted-foreground mx-auto mb-3 sm:mb-4" />
            <h2 className="text-base sm:text-xl font-display font-semibold text-foreground mb-1 sm:mb-2">
              {uploading ? "Processing..." : "Drop your data file here"}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Supports CSV, Excel (.xlsx, .xls), and JSON files
            </p>
          </div>

          {/* Data preview */}
          {previewRows.length > 0 && (
            <Card className="mt-4 sm:mt-6">
              <CardHeader className="p-3 sm:p-6">
                <CardTitle className="text-sm sm:text-lg font-display">Data Preview (first 20 rows)</CardTitle>
              </CardHeader>
              <CardContent className="overflow-auto max-h-[300px] sm:max-h-[400px] p-0 sm:p-6 sm:pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {previewCols.map((col) => (
                        <TableHead key={col} className="text-xs whitespace-nowrap">{col}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.map((row, i) => (
                      <TableRow key={i}>
                        {previewCols.map((col) => (
                          <TableCell key={col} className="max-w-[120px] sm:max-w-[200px] truncate text-xs">
                            {String(row[col] ?? "")}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Quick Insight Charts */}
          {previewRows.length > 0 && previewColumns.length > 0 && (
            <DataPreviewCharts rows={previewRows} columns={previewColumns} />
          )}
        </div>

        {/* Recent datasets sidebar - collapses below on mobile */}
        <aside className="border-t lg:border-t-0 lg:border-l border-border p-3 sm:p-6 overflow-auto lg:flex-[1]">
          <h3 className="text-sm sm:text-lg font-display font-semibold text-foreground mb-3 sm:mb-4 flex items-center gap-2">
            <Clock className="h-4 w-4 sm:h-5 sm:w-5" /> Recent Datasets
          </h3>
          {recentDatasets.length === 0 ? (
            <p className="text-muted-foreground text-xs sm:text-sm">No datasets yet. Upload your first file!</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 sm:gap-3">
              {recentDatasets.map((ds) => (
                <Card key={ds.id} className="cursor-pointer hover:border-primary/50 transition-colors group">
                  <CardContent className="p-3 sm:p-4">
                    <div className="flex items-start justify-between">
                      <div onClick={() => openDataset(ds)} className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary flex-shrink-0" />
                          <span className="font-medium text-xs sm:text-sm truncate">{ds.name}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {ds.row_count} rows · {ds.column_count} cols
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(ds.created_at), "MMM d, yyyy HH:mm")}
                        </p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteDataset(ds.id); }}
                        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
                      >
                        <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default Upload;
