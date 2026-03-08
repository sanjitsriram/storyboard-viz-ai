import { useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, AreaChart, Area, RadarChart, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Radar,
} from "recharts";
import { useNavigate } from "react-router-dom";
import { Layers } from "lucide-react";

const COLORS = [
  "hsl(213, 94%, 58%)",
  "hsl(142, 72%, 42%)",
  "hsl(44, 100%, 55%)",
  "hsl(280, 68%, 60%)",
  "hsl(0, 62%, 45%)",
  "hsl(173, 80%, 40%)",
];

interface ColumnMeta { name: string; type: string; }

const Visualisation = () => {
  const { currentDataset, parsedRows } = useData();
  const navigate = useNavigate();

  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];
  const numericCols = columns.filter((c) => c.type === "number");
  const categoricalCols = columns.filter((c) => c.type === "string");
  const dateCols = columns.filter((c) => c.type === "date");

  const charts = useMemo(() => {
    const result: { title: string; type: string; data: any[]; xKey?: string; yKey?: string }[] = [];

    // Bar charts for each numeric vs first categorical
    if (categoricalCols[0]) {
      numericCols.forEach((nc) => {
        const groups: Record<string, number> = {};
        parsedRows.forEach((r) => {
          const key = String(r[categoricalCols[0].name] ?? "Other");
          groups[key] = (groups[key] || 0) + Number(r[nc.name] || 0);
        });
        result.push({
          title: `${nc.name} by ${categoricalCols[0].name}`,
          type: "bar",
          data: Object.entries(groups).slice(0, 12).map(([name, value]) => ({ name, value })),
        });
      });
    }

    // Pie for each categorical
    categoricalCols.slice(0, 3).forEach((cc) => {
      const groups: Record<string, number> = {};
      parsedRows.forEach((r) => {
        const k = String(r[cc.name] ?? "Other");
        groups[k] = (groups[k] || 0) + 1;
      });
      result.push({
        title: `${cc.name} Distribution`,
        type: "pie",
        data: Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, value]) => ({ name, value })),
      });
    });

    // Line charts for date cols
    dateCols.forEach((dc) => {
      numericCols.slice(0, 2).forEach((nc) => {
        const sorted = [...parsedRows].sort(
          (a, b) => new Date(String(a[dc.name])).getTime() - new Date(String(b[dc.name])).getTime()
        );
        result.push({
          title: `${nc.name} over ${dc.name}`,
          type: "line",
          data: sorted.slice(0, 100).map((r) => ({
            date: new Date(String(r[dc.name])).toLocaleDateString(),
            value: Number(r[nc.name] || 0),
          })),
        });
      });
    });

    // Scatter for pairs of numeric
    if (numericCols.length >= 2) {
      result.push({
        title: `${numericCols[0].name} vs ${numericCols[1].name}`,
        type: "scatter",
        data: parsedRows.slice(0, 200).map((r) => ({
          x: Number(r[numericCols[0].name] || 0),
          y: Number(r[numericCols[1].name] || 0),
        })),
        xKey: numericCols[0].name,
        yKey: numericCols[1].name,
      });
    }

    return result;
  }, [parsedRows, columns]);

  if (!currentDataset) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-muted-foreground">
        <Layers className="h-16 w-16" />
        <h2 className="text-xl font-display">No Dataset Selected</h2>
        <button onClick={() => navigate("/upload")} className="text-primary hover:underline">Go to Upload →</button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <h1 className="text-2xl font-display font-bold">All Visualisations</h1>
      <p className="text-sm text-muted-foreground">{charts.length} charts generated from your data</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {charts.map((chart, i) => (
          <Card key={i}>
            <CardHeader>
              <CardTitle className="text-sm font-display">{chart.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                {chart.type === "bar" ? (
                  <BarChart data={chart.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip />
                    <Bar dataKey="value" fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                ) : chart.type === "pie" ? (
                  <PieChart>
                    <Pie data={chart.data} cx="50%" cy="50%" outerRadius={90} dataKey="value" label>
                      {chart.data.map((_, j) => (
                        <Cell key={j} fill={COLORS[j % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                ) : chart.type === "scatter" ? (
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="x" name={chart.xKey} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis dataKey="y" name={chart.yKey} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip />
                    <Scatter data={chart.data} fill={COLORS[i % COLORS.length]} />
                  </ScatterChart>
                ) : (
                  <AreaChart data={chart.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="value" stroke={COLORS[i % COLORS.length]} fill={COLORS[i % COLORS.length]} fillOpacity={0.15} />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default Visualisation;
