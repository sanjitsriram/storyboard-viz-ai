import { useState } from "react";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useNavigate } from "react-router-dom";
import { Layers, BarChart3, TableProperties, Sparkles, FileSearch, Loader2 } from "lucide-react";
import { useMemo, useEffect } from "react";
import DataProfiling from "@/components/DataProfiling";
import PivotTable from "@/components/PivotTable";
import AiInsights from "@/components/AiInsights";
import VisualisationCharts from "@/components/VisualisationCharts";

interface ColumnMeta { name: string; type: string; }

const Visualisation = () => {
  const { currentDataset, parsedRows, setCurrentDataset, setParsedRows } = useData();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  // Auto-load most recent dataset if none is selected
  useEffect(() => {
    if (currentDataset || !user) return;
    setLoading(true);
    supabase
      .from("datasets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data && data[0]) {
          setCurrentDataset(data[0]);
          setParsedRows((data[0].parsed_data as Record<string, unknown>[]) || []);
        }
        setLoading(false);
      });
  }, [currentDataset, user, setCurrentDataset, setParsedRows]);

  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-muted-foreground">
        <Loader2 className="h-10 w-10 animate-spin" />
        <p>Loading your dataset...</p>
      </div>
    );
  }

  if (!currentDataset) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-muted-foreground">
        <Layers className="h-16 w-16" />
        <h2 className="text-xl font-display">No Dataset Selected</h2>
        <p>Upload or select a dataset to visualise.</p>
        <button onClick={() => navigate("/upload")} className="text-primary hover:underline">Go to Upload →</button>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 animate-fade-in">
      <div>
        <h1 className="text-xl sm:text-2xl font-display font-bold text-foreground">Data Analysis</h1>
        <p className="text-xs sm:text-sm text-muted-foreground truncate">{currentDataset.name} · {parsedRows.length} rows · {columns.length} columns</p>
      </div>

      <Tabs defaultValue="charts" className="w-full">
        <TabsList className="mb-4 w-full sm:w-auto flex overflow-x-auto">
          <TabsTrigger value="charts" className="gap-1 sm:gap-1.5 text-xs sm:text-sm flex-1 sm:flex-none">
            <BarChart3 className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> Charts
          </TabsTrigger>
          <TabsTrigger value="profiling" className="gap-1 sm:gap-1.5 text-xs sm:text-sm flex-1 sm:flex-none">
            <FileSearch className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> Profiling
          </TabsTrigger>
          <TabsTrigger value="pivot" className="gap-1 sm:gap-1.5 text-xs sm:text-sm flex-1 sm:flex-none">
            <TableProperties className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> Pivot
          </TabsTrigger>
          <TabsTrigger value="ai" className="gap-1 sm:gap-1.5 text-xs sm:text-sm flex-1 sm:flex-none">
            <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> AI
          </TabsTrigger>
        </TabsList>

        <TabsContent value="charts">
          <VisualisationCharts />
        </TabsContent>

        <TabsContent value="profiling">
          <DataProfiling rows={parsedRows} columns={columns} />
        </TabsContent>

        <TabsContent value="pivot">
          <PivotTable rows={parsedRows} columns={columns} />
        </TabsContent>

        <TabsContent value="ai">
          <AiInsights />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Visualisation;
