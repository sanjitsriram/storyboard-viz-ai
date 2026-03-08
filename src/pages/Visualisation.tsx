import { useMemo, useState } from "react";
import { useData } from "@/contexts/DataContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ScatterChart, Scatter, AreaChart, Area, RadarChart, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Radar, Treemap,
} from "recharts";
import { useNavigate } from "react-router-dom";
import { Layers, BarChart3, PieChart as PieIcon, TrendingUp, Crosshair, Activity, TreePine, Maximize2, Minimize2 } from "lucide-react";

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--chart-6))",
];

interface ColumnMeta { name: string; type: string; }

const tooltipStyle = {
  background: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  fontSize: 12,
  color: "hsl(var(--foreground))",
};

const Visualisation = () => {
  const { currentDataset, parsedRows } = useData();
  const navigate = useNavigate();
  const [expandedChart, setExpandedChart] = useState<number | null>(null);
  const [selectedNumeric, setSelectedNumeric] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");

  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];
  const numericCols = columns.filter((c) => c.type === "number");
  const categoricalCols = columns.filter((c) => c.type === "string");
  const dateCols = columns.filter((c) => c.type === "date");

  // Set defaults
  const activeNumeric = selectedNumeric || numericCols[0]?.name || "";
  const activeCategory = selectedCategory || categoricalCols[0]?.name || "";

  // ── Chart data generators ──────────────────────────────────────────

  const barData = useMemo(() => {
    if (!activeCategory || !activeNumeric) return [];
    const groups: Record<string, number> = {};
    parsedRows.forEach((r) => {
      const key = String(r[activeCategory] ?? "Other");
      groups[key] = (groups[key] || 0) + Number(r[activeNumeric] || 0);
    });
    return Object.entries(groups)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([name, value]) => ({ name, value }));
  }, [parsedRows, activeNumeric, activeCategory]);

  const pieData = useMemo(() => {
    if (!activeCategory) return [];
    const groups: Record<string, number> = {};
    parsedRows.forEach((r) => {
      const k = String(r[activeCategory] ?? "Other");
      groups[k] = (groups[k] || 0) + 1;
    });
    return Object.entries(groups)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, value]) => ({ name, value }));
  }, [parsedRows, activeCategory]);

  const areaData = useMemo(() => {
    if (!dateCols[0] || !activeNumeric) return [];
    const sorted = [...parsedRows].sort(
      (a, b) => new Date(String(a[dateCols[0].name])).getTime() - new Date(String(b[dateCols[0].name])).getTime()
    );
    return sorted.slice(0, 150).map((r) => ({
      date: new Date(String(r[dateCols[0].name])).toLocaleDateString(),
      value: Number(r[activeNumeric] || 0),
    }));
  }, [parsedRows, dateCols, activeNumeric]);

  const scatterData = useMemo(() => {
    if (numericCols.length < 2) return [];
    const xCol = numericCols[0].name;
    const yCol = numericCols[1].name;
    return parsedRows.slice(0, 300).map((r) => ({
      x: Number(r[xCol] || 0),
      y: Number(r[yCol] || 0),
    }));
  }, [parsedRows, numericCols]);

  const radarData = useMemo(() => {
    if (numericCols.length < 3 || !activeCategory) return [];
    const categories = [...new Set(parsedRows.map((r) => String(r[activeCategory])))].slice(0, 6);
    return numericCols.slice(0, 6).map((col) => {
      const entry: Record<string, unknown> = { metric: col.name };
      categories.forEach((cat) => {
        const vals = parsedRows.filter((r) => String(r[activeCategory]) === cat).map((r) => Number(r[col.name] || 0));
        entry[cat] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      });
      return entry;
    });
  }, [parsedRows, numericCols, activeCategory]);

  const treemapData = useMemo(() => {
    if (!activeCategory || !activeNumeric) return [];
    const groups: Record<string, number> = {};
    parsedRows.forEach((r) => {
      const key = String(r[activeCategory] ?? "Other");
      groups[key] = (groups[key] || 0) + Number(r[activeNumeric] || 0);
    });
    return Object.entries(groups)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([name, size], i) => ({ name, size, fill: COLORS[i % COLORS.length] }));
  }, [parsedRows, activeNumeric, activeCategory]);

  // ── Stats summary ──────────────────────────────────────────────────

  const stats = useMemo(() => {
    if (!activeNumeric) return null;
    const vals = parsedRows.map((r) => Number(r[activeNumeric])).filter((n) => !isNaN(n));
    if (!vals.length) return null;
    const sorted = [...vals].sort((a, b) => a - b);
    return {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      avg: vals.reduce((a, b) => a + b, 0) / vals.length,
      median: sorted[Math.floor(sorted.length / 2)],
      count: vals.length,
    };
  }, [parsedRows, activeNumeric]);

  if (!currentDataset) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-muted-foreground">
        <Layers className="h-16 w-16" />
        <h2 className="text-xl font-display">No Dataset Selected</h2>
        <button onClick={() => navigate("/upload")} className="text-primary hover:underline">Go to Upload →</button>
      </div>
    );
  }

  const chartHeight = (idx: number) => expandedChart === idx ? 480 : 300;

  const ChartWrapper = ({ index, title, icon, children }: { index: number; title: string; icon: React.ReactNode; children: React.ReactNode }) => (
    <Card className={expandedChart === index ? "lg:col-span-2" : ""}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-display flex items-center gap-2">
          {icon} {title}
        </CardTitle>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => setExpandedChart(expandedChart === index ? null : index)}
        >
          {expandedChart === index ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </Button>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );

  const radarCategories = radarData.length > 0
    ? Object.keys(radarData[0]).filter((k) => k !== "metric")
    : [];

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">Visualisations</h1>
          <p className="text-sm text-muted-foreground">{currentDataset.name} · {parsedRows.length} rows</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {numericCols.length > 0 && (
            <Select value={activeNumeric} onValueChange={setSelectedNumeric}>
              <SelectTrigger className="w-[180px] h-9 text-xs">
                <SelectValue placeholder="Numeric column" />
              </SelectTrigger>
              <SelectContent>
                {numericCols.map((c) => (
                  <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {categoricalCols.length > 0 && (
            <Select value={activeCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-[180px] h-9 text-xs">
                <SelectValue placeholder="Category column" />
              </SelectTrigger>
              <SelectContent>
                {categoricalCols.map((c) => (
                  <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Stats row */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Min", value: stats.min },
            { label: "Max", value: stats.max },
            { label: "Average", value: stats.avg },
            { label: "Median", value: stats.median },
            { label: "Count", value: stats.count },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-3 text-center">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-lg font-display font-bold text-foreground">
                  {s.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {barData.length > 0 && (
          <ChartWrapper index={0} title={`${activeNumeric} by ${activeCategory}`} icon={<BarChart3 className="h-4 w-4 text-primary" />}>
            <ResponsiveContainer width="100%" height={chartHeight(0)}>
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} angle={-25} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {barData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartWrapper>
        )}

        {pieData.length > 0 && (
          <ChartWrapper index={1} title={`${activeCategory} Distribution`} icon={<PieIcon className="h-4 w-4 text-chart-3" />}>
            <ResponsiveContainer width="100%" height={chartHeight(1)}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={expandedChart === 1 ? 150 : 100}
                  innerRadius={expandedChart === 1 ? 60 : 40}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {pieData.map((_, j) => (
                    <Cell key={j} fill={COLORS[j % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartWrapper>
        )}

        {areaData.length > 0 && (
          <ChartWrapper index={2} title={`${activeNumeric} over Time`} icon={<TrendingUp className="h-4 w-4 text-chart-2" />}>
            <ResponsiveContainer width="100%" height={chartHeight(2)}>
              <AreaChart data={areaData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="value" stroke="hsl(var(--chart-2))" fill="hsl(var(--chart-2))" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartWrapper>
        )}

        {scatterData.length > 0 && (
          <ChartWrapper index={3} title={`${numericCols[0]?.name} vs ${numericCols[1]?.name}`} icon={<Crosshair className="h-4 w-4 text-chart-4" />}>
            <ResponsiveContainer width="100%" height={chartHeight(3)}>
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="x" name={numericCols[0]?.name} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis dataKey="y" name={numericCols[1]?.name} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Scatter data={scatterData} fill="hsl(var(--chart-4))" />
              </ScatterChart>
            </ResponsiveContainer>
          </ChartWrapper>
        )}

        {radarData.length > 0 && radarCategories.length > 0 && (
          <ChartWrapper index={4} title="Multi-Metric Radar" icon={<Activity className="h-4 w-4 text-chart-5" />}>
            <ResponsiveContainer width="100%" height={chartHeight(4)}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <PolarRadiusAxis tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                {radarCategories.slice(0, 4).map((cat, i) => (
                  <Radar key={cat} name={cat} dataKey={cat} stroke={COLORS[i]} fill={COLORS[i]} fillOpacity={0.15} />
                ))}
                <Legend />
                <Tooltip contentStyle={tooltipStyle} />
              </RadarChart>
            </ResponsiveContainer>
          </ChartWrapper>
        )}

        {treemapData.length > 0 && (
          <ChartWrapper index={5} title={`${activeNumeric} Treemap by ${activeCategory}`} icon={<TreePine className="h-4 w-4 text-chart-6" />}>
            <ResponsiveContainer width="100%" height={chartHeight(5)}>
              <Treemap
                data={treemapData}
                dataKey="size"
                nameKey="name"
                stroke="hsl(var(--background))"
                content={({ x, y, width, height, name, value }: any) => {
                  if (width < 40 || height < 30) return null;
                  return (
                    <g>
                      <rect x={x} y={y} width={width} height={height} fill={treemapData.find(d => d.name === name)?.fill || COLORS[0]} rx={4} />
                      <text x={x + width / 2} y={y + height / 2 - 6} textAnchor="middle" fill="hsl(var(--primary-foreground))" fontSize={11} fontWeight={600}>
                        {String(name).slice(0, 12)}
                      </text>
                      <text x={x + width / 2} y={y + height / 2 + 10} textAnchor="middle" fill="hsl(var(--primary-foreground))" fontSize={9} opacity={0.8}>
                        {Number(value).toLocaleString()}
                      </text>
                    </g>
                  );
                }}
              />
            </ResponsiveContainer>
          </ChartWrapper>
        )}
      </div>
    </div>
  );
};

export default Visualisation;
