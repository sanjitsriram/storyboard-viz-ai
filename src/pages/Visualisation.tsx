import { useState } from "react";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useNavigate } from "react-router-dom";
import { Layers, BarChart3, TableProperties, Sparkles, FileSearch, Loader2, Search, Grid3X3, Calculator, Brain, Merge } from "lucide-react";
import { useEffect } from "react";
import DataProfiling from "@/components/DataProfiling";
import PivotTable from "@/components/PivotTable";
import AiInsights from "@/components/AiInsights";
import VisualisationCharts from "@/components/VisualisationCharts";
import DataExplorer from "@/components/DataExplorer";
import CorrelationMatrix from "@/components/CorrelationMatrix";
import DataTransform from "@/components/DataTransform";
import PredictiveAnalytics from "@/components/PredictiveAnalytics";
import DataMerge from "@/components/DataMerge";

interface ColumnMeta { name: string; type: string; }

const Visualisation = () => {
  const { currentDataset, parsedRows, setCurrentDataset, setParsedRows } = useData();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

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

      <Tabs defaultValue="explorer" className="w-full">
        <TabsList className="mb-4 w-full flex overflow-x-auto">
          <TabsTrigger value="explorer" className="gap-1 text-xs flex-1 sm:flex-none">
            <Search className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">Explorer</span>
          </TabsTrigger>
          <TabsTrigger value="charts" className="gap-1 text-xs flex-1 sm:flex-none">
            <BarChart3 className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">Charts</span>
          </TabsTrigger>
          <TabsTrigger value="correlation" className="gap-1 text-xs flex-1 sm:flex-none">
            <Grid3X3 className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">Correlation</span>
          </TabsTrigger>
          <TabsTrigger value="transform" className="gap-1 text-xs flex-1 sm:flex-none">
            <Calculator className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">Transform</span>
          </TabsTrigger>
          <TabsTrigger value="profiling" className="gap-1 text-xs flex-1 sm:flex-none">
            <FileSearch className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">Profiling</span>
          </TabsTrigger>
          <TabsTrigger value="pivot" className="gap-1 text-xs flex-1 sm:flex-none">
            <TableProperties className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">Pivot</span>
          </TabsTrigger>
          <TabsTrigger value="predict" className="gap-1 text-xs flex-1 sm:flex-none">
            <Brain className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">Predict</span>
          </TabsTrigger>
          <TabsTrigger value="merge" className="gap-1 text-xs flex-1 sm:flex-none">
            <Merge className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">Merge</span>
          </TabsTrigger>
          <TabsTrigger value="ai" className="gap-1 text-xs flex-1 sm:flex-none">
            <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">AI</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="explorer"><DataExplorer /></TabsContent>
        <TabsContent value="charts"><VisualisationCharts /></TabsContent>
        <TabsContent value="correlation"><CorrelationMatrix /></TabsContent>
        <TabsContent value="transform"><DataTransform /></TabsContent>
        <TabsContent value="profiling"><DataProfiling rows={parsedRows} columns={columns} /></TabsContent>
        <TabsContent value="pivot"><PivotTable rows={parsedRows} columns={columns} /></TabsContent>
        <TabsContent value="predict"><PredictiveAnalytics /></TabsContent>
        <TabsContent value="merge"><DataMerge /></TabsContent>
        <TabsContent value="ai"><AiInsights /></TabsContent>
      </Tabs>
    </div>
  );
};

export default Visualisation;
