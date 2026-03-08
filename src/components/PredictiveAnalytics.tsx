import { useState, useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, Brain, Sparkles, BarChart3 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  AreaChart, Area, ReferenceLine,
} from "recharts";

interface ColumnMeta { name: string; type: string; }

const tooltipStyle = {
  background: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  fontSize: 12,
  color: "hsl(var(--foreground))",
};

const PredictiveAnalytics = () => {
  const { currentDataset, parsedRows } = useData();
  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];
  const numericCols = columns.filter((c) => c.type === "number");
  const dateCols = columns.filter((c) => c.type === "date");
  const { toast } = useToast();

  const [targetCol, setTargetCol] = useState(numericCols[0]?.name || "");
  const [loading, setLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [analysisType, setAnalysisType] = useState<"forecast" | "anomaly" | "regression">("forecast");

  // Simple linear regression for trend line
  const trendData = useMemo(() => {
    if (!targetCol) return { data: [], slope: 0, intercept: 0, r2: 0 };
    const vals = parsedRows.map((r, i) => ({ x: i, y: Number(r[targetCol] || 0) })).filter((v) => !isNaN(v.y));
    if (vals.length < 3) return { data: [], slope: 0, intercept: 0, r2: 0 };

    const n = vals.length;
    const sumX = vals.reduce((s, v) => s + v.x, 0);
    const sumY = vals.reduce((s, v) => s + v.y, 0);
    const sumXY = vals.reduce((s, v) => s + v.x * v.y, 0);
    const sumX2 = vals.reduce((s, v) => s + v.x * v.x, 0);
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    const meanY = sumY / n;
    const ssRes = vals.reduce((s, v) => s + (v.y - (slope * v.x + intercept)) ** 2, 0);
    const ssTot = vals.reduce((s, v) => s + (v.y - meanY) ** 2, 0);
    const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

    // Generate data with actual + trend + forecast
    const dateCol = dateCols[0]?.name;
    const chartData = vals.slice(-100).map((v, i) => ({
      index: i,
      label: dateCol ? String(parsedRows[v.x]?.[dateCol] ?? i) : String(v.x),
      actual: v.y,
      trend: slope * v.x + intercept,
      type: "historical" as string,
    }));

    // Forecast 10 periods
    const lastX = vals[vals.length - 1].x;
    for (let i = 1; i <= 10; i++) {
      chartData.push({
        index: chartData.length,
        label: `+${i}`,
        actual: NaN,
        trend: slope * (lastX + i) + intercept,
        type: "forecast" as string,
      });
    }

    return { data: chartData, slope, intercept, r2 };
  }, [parsedRows, targetCol, dateCols]);

  // Anomaly detection (simple z-score)
  const anomalies = useMemo(() => {
    if (!targetCol) return [];
    const vals = parsedRows.map((r, i) => ({ idx: i, val: Number(r[targetCol] || 0) })).filter((v) => !isNaN(v.val));
    if (vals.length < 5) return [];
    const mean = vals.reduce((s, v) => s + v.val, 0) / vals.length;
    const std = Math.sqrt(vals.reduce((s, v) => s + (v.val - mean) ** 2, 0) / vals.length);
    if (std === 0) return [];
    return vals
      .map((v) => ({ ...v, zScore: (v.val - mean) / std }))
      .filter((v) => Math.abs(v.zScore) > 2)
      .sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore))
      .slice(0, 20);
  }, [parsedRows, targetCol]);

  // Correlation ranking
  const correlations = useMemo(() => {
    if (!targetCol || numericCols.length < 2) return [];
    const target = parsedRows.map((r) => Number(r[targetCol])).filter((n) => !isNaN(n));
    return numericCols
      .filter((c) => c.name !== targetCol)
      .map((col) => {
        const other = parsedRows.map((r) => Number(r[col.name])).filter((n) => !isNaN(n));
        const n = Math.min(target.length, other.length);
        if (n < 3) return { col: col.name, r: 0 };
        const mT = target.slice(0, n).reduce((a, b) => a + b, 0) / n;
        const mO = other.slice(0, n).reduce((a, b) => a + b, 0) / n;
        let num = 0, dT = 0, dO = 0;
        for (let i = 0; i < n; i++) {
          num += (target[i] - mT) * (other[i] - mO);
          dT += (target[i] - mT) ** 2;
          dO += (other[i] - mO) ** 2;
        }
        const den = Math.sqrt(dT * dO);
        return { col: col.name, r: den === 0 ? 0 : num / den };
      })
      .sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  }, [parsedRows, targetCol, numericCols]);

  const runAIAnalysis = async () => {
    if (!currentDataset) return;
    setLoading(true);
    setAiAnalysis("");

    const stats = numericCols.map((c) => {
      const vals = parsedRows.map((r) => Number(r[c.name])).filter((n) => !isNaN(n));
      if (!vals.length) return null;
      const sorted = [...vals].sort((a, b) => a - b);
      return `${c.name}: min=${sorted[0]}, max=${sorted[sorted.length - 1]}, mean=${(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)}, n=${vals.length}`;
    }).filter(Boolean).join("\n");

    const prompts: Record<string, string> = {
      forecast: `Analyze the following dataset and provide a detailed forecast/prediction for the column "${targetCol}". Include: 1) Current trend direction and strength 2) Predicted range for next periods 3) Confidence level of the prediction 4) Key factors influencing the trend 5) Risk factors and potential disruptions. R² value: ${trendData.r2.toFixed(4)}, Slope: ${trendData.slope.toFixed(4)}`,
      anomaly: `Analyze anomalies in the "${targetCol}" column. Found ${anomalies.length} outliers with z-scores > 2. Top anomalies: ${anomalies.slice(0, 5).map((a) => `Row ${a.idx}: value=${a.val.toFixed(2)}, z-score=${a.zScore.toFixed(2)}`).join("; ")}. Provide: 1) Analysis of each anomaly's significance 2) Possible causes 3) Whether they should be treated or kept 4) Impact on overall analysis`,
      regression: `Perform regression analysis on "${targetCol}" with these correlations: ${correlations.slice(0, 5).map((c) => `${c.col}: r=${c.r.toFixed(3)}`).join(", ")}. Provide: 1) Which variables are strongest predictors 2) Multivariate relationship insights 3) Recommended regression model 4) Feature engineering suggestions 5) Potential confounders`,
    };

    try {
      const { data, error } = await supabase.functions.invoke("ai-advisor", {
        body: {
          messages: [{ role: "user", content: prompts[analysisType] }],
          dataContext: `Dataset: ${currentDataset.name}\nRows: ${parsedRows.length}\nStats:\n${stats}\nSample: ${JSON.stringify(parsedRows.slice(0, 5))}`,
        },
      });
      if (error) throw error;
      setAiAnalysis(data.content);
    } catch (err: any) {
      toast({ title: "AI analysis failed", description: err.message, variant: "destructive" });
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap gap-2 items-center">
        <Select value={targetCol} onValueChange={setTargetCol}>
          <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Target column" /></SelectTrigger>
          <SelectContent>{numericCols.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={analysisType} onValueChange={(v) => setAnalysisType(v as any)}>
          <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="forecast">📈 Forecast</SelectItem>
            <SelectItem value="anomaly">🔍 Anomaly</SelectItem>
            <SelectItem value="regression">📊 Regression</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" onClick={runAIAnalysis} disabled={loading || !targetCol} className="gap-1.5 text-xs">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Brain className="h-3.5 w-3.5" />}
          Run AI Analysis
        </Button>
      </div>

      {/* Stats Cards */}
      {targetCol && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-[10px] text-muted-foreground">Trend Direction</p>
              <p className="text-lg font-display font-bold" style={{ color: trendData.slope > 0 ? "hsl(var(--success))" : "hsl(var(--destructive))" }}>
                {trendData.slope > 0 ? "↗ Upward" : trendData.slope < 0 ? "↘ Downward" : "→ Flat"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-[10px] text-muted-foreground">R² Score</p>
              <p className="text-lg font-display font-bold">{trendData.r2.toFixed(3)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-[10px] text-muted-foreground">Anomalies Found</p>
              <p className="text-lg font-display font-bold" style={{ color: anomalies.length > 5 ? "hsl(var(--warning))" : "hsl(var(--foreground))" }}>
                {anomalies.length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-[10px] text-muted-foreground">Top Predictor</p>
              <p className="text-sm font-display font-bold truncate">{correlations[0]?.col || "N/A"}</p>
              <p className="text-[10px] text-muted-foreground">r={correlations[0]?.r.toFixed(3) || "0"}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Trend + Forecast Chart */}
      {trendData.data.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-display flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> Trend & Forecast
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={trendData.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend />
                <Area type="monotone" dataKey="actual" name="Actual" stroke="hsl(var(--chart-1))" fill="hsl(var(--chart-1))" fillOpacity={0.1} connectNulls={false} />
                <Line type="monotone" dataKey="trend" name="Trend/Forecast" stroke="hsl(var(--chart-4))" strokeDasharray="5 5" dot={false} />
                <ReferenceLine x={trendData.data.find((d) => d.type === "forecast")?.label} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" label="Forecast →" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Correlation Rankings */}
      {correlations.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-display flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-chart-2" /> Correlation with {targetCol}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {correlations.slice(0, 8).map((c) => (
                <div key={c.col} className="flex items-center gap-3">
                  <span className="text-xs w-[120px] truncate">{c.col}</span>
                  <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden relative">
                    <div
                      className="absolute top-0 h-full rounded-full transition-all"
                      style={{
                        width: `${Math.abs(c.r) * 100}%`,
                        left: c.r >= 0 ? "50%" : `${50 - Math.abs(c.r) * 50}%`,
                        backgroundColor: c.r >= 0 ? "hsl(var(--success))" : "hsl(var(--destructive))",
                        maxWidth: "50%",
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-px h-full bg-muted-foreground/30" />
                    </div>
                  </div>
                  <Badge variant={Math.abs(c.r) > 0.7 ? "default" : "secondary"} className="text-[10px] w-[55px] justify-center">
                    {c.r.toFixed(3)}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* AI Analysis */}
      {(loading || aiAnalysis) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-display flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" /> AI Predictive Analysis
              {loading && <Badge variant="secondary" className="text-xs">Analyzing...</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-3 py-8 justify-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                <p>Running predictive analysis...</p>
              </div>
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none text-foreground text-sm leading-relaxed">
                <ReactMarkdown>{aiAnalysis}</ReactMarkdown>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PredictiveAnalytics;
