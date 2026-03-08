import { useMemo, useState, useEffect } from "react";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardFilters, FilterValues, applyFilters } from "@/components/DashboardFilters";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area,
} from "recharts";
import { TrendingUp, Hash, Layers, Calendar, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
const COLORS = [
  "hsl(213, 94%, 58%)",
  "hsl(142, 72%, 42%)",
  "hsl(44, 100%, 55%)",
  "hsl(280, 68%, 60%)",
  "hsl(0, 62%, 45%)",
  "hsl(173, 80%, 40%)",
];

interface ColumnMeta {
  name: string;
  type: string;
}

const Dashboard = () => {
  const { currentDataset, parsedRows, setCurrentDataset, setParsedRows } = useData();
  const { user } = useAuth();
  const [filters, setFilters] = useState<FilterValues>({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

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
  const filteredRows = useMemo(() => applyFilters(parsedRows, filters), [parsedRows, filters]);

  const numericCols = columns.filter((c) => c.type === "number");
  const categoricalCols = columns.filter((c) => c.type === "string");
  const dateCols = columns.filter((c) => c.type === "date");

  // KPIs from numeric columns
  const kpis = useMemo(() => {
    return numericCols.slice(0, 4).map((col) => {
      const vals = filteredRows.map((r) => Number(r[col.name])).filter((n) => !isNaN(n));
      return {
        name: col.name,
        sum: vals.reduce((a, b) => a + b, 0),
        avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0,
        count: vals.length,
      };
    });
  }, [numericCols, filteredRows]);

  // Bar chart: first categorical vs first numeric
  const barData = useMemo(() => {
    if (!categoricalCols[0] || !numericCols[0]) return [];
    const groups: Record<string, number> = {};
    filteredRows.forEach((r) => {
      const key = String(r[categoricalCols[0].name] ?? "Other");
      groups[key] = (groups[key] || 0) + Number(r[numericCols[0].name] || 0);
    });
    return Object.entries(groups)
      .slice(0, 10)
      .map(([name, value]) => ({ name, value }));
  }, [filteredRows, categoricalCols, numericCols]);

  // Pie chart: second categorical distribution
  const pieData = useMemo(() => {
    const col = categoricalCols[0];
    if (!col) return [];
    const groups: Record<string, number> = {};
    filteredRows.forEach((r) => {
      const key = String(r[col.name] ?? "Other");
      groups[key] = (groups[key] || 0) + 1;
    });
    return Object.entries(groups)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value]) => ({ name, value }));
  }, [filteredRows, categoricalCols]);

  // Line chart: date col vs numeric
  const lineData = useMemo(() => {
    if (!dateCols[0] || !numericCols[0]) return [];
    const sorted = [...filteredRows].sort(
      (a, b) => new Date(String(a[dateCols[0].name])).getTime() - new Date(String(b[dateCols[0].name])).getTime()
    );
    return sorted.slice(0, 100).map((r) => ({
      date: new Date(String(r[dateCols[0].name])).toLocaleDateString(),
      value: Number(r[numericCols[0].name] || 0),
    }));
  }, [filteredRows, dateCols, numericCols]);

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
        <p>Upload or select a dataset to see your dashboard.</p>
        <button onClick={() => navigate("/upload")} className="text-primary hover:underline">
          Go to Upload →
        </button>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-display font-bold text-foreground truncate">{currentDataset.name}</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          {currentDataset.row_count} rows · {currentDataset.column_count} columns
        </p>
      </div>

      {/* Filters */}
      <DashboardFilters filters={filters} setFilters={setFilters} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        {kpis.map((kpi, i) => (
          <Card key={kpi.name}>
            <CardContent className="p-3 sm:p-5">
              <div className="flex items-center justify-between mb-1 sm:mb-2">
                <span className="text-[10px] sm:text-xs text-muted-foreground uppercase tracking-wider truncate">{kpi.name}</span>
                {i % 2 === 0 ? (
                  <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-success flex-shrink-0" />
                ) : (
                  <Hash className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary flex-shrink-0" />
                )}
              </div>
              <p className="text-lg sm:text-2xl font-display font-bold">
                {kpi.sum.toLocaleString(undefined, { maximumFractionDigits: 1 })}
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-1">
                Avg: {kpi.avg.toLocaleString(undefined, { maximumFractionDigits: 2 })} · Count: {kpi.count}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-6">
        {/* Bar Chart */}
        {barData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-display">
                {numericCols[0]?.name} by {categoricalCols[0]?.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="value" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Pie Chart */}
        {pieData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-display">
                {categoricalCols[0]?.name} Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} dataKey="value" label>
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Line / Area Chart */}
        {lineData.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-sm font-display">
                {numericCols[0]?.name} over Time
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={lineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={COLORS[0]}
                    fill={COLORS[0]}
                    fillOpacity={0.15}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
