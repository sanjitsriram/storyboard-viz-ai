import { useMemo, useState, useEffect } from "react";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, AreaChart, Area, Legend,
} from "recharts";
import {
  DollarSign, Hash, TrendingUp, Activity, Layers, Crown, Lock, Loader2, Timer,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { DashboardFilters, FilterValues, applyFilters } from "@/components/DashboardFilters";
import { PaymentDialog } from "@/components/PaymentGateway";

interface ColumnMeta { name: string; type: string; }

const COLORS = [
  "hsl(200, 80%, 50%)",
  "hsl(168, 70%, 45%)",
  "hsl(30, 90%, 55%)",
  "hsl(0, 70%, 55%)",
  "hsl(220, 80%, 55%)",
  "hsl(280, 60%, 55%)",
];

const KPI_ICONS = [DollarSign, Hash, Activity, TrendingUp];
const KPI_COLORS = [
  "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
  "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
  "bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400",
  "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
];

const tooltipStyle = {
  background: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  fontSize: 12,
  color: "hsl(var(--foreground))",
};

const formatCompact = (n: number) => {
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (Math.abs(n) >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
};

const PremiumDashboard = () => {
  const { currentDataset, parsedRows, setCurrentDataset, setParsedRows } = useData();
  const { user } = useAuth();
  const {
    isPremium, isTrialing, trialExpired, trialDaysLeft, loading: subLoading, refetch,
  } = useSubscription();
  const [filters, setFilters] = useState<FilterValues>({});
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>("All");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const navigate = useNavigate();

  // Auto-load most recent dataset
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
        if (data?.[0]) {
          setCurrentDataset(data[0]);
          setParsedRows((data[0].parsed_data as Record<string, unknown>[]) || []);
        }
        setLoading(false);
      });
  }, [currentDataset, user, setCurrentDataset, setParsedRows]);

  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];
  const numericCols = columns.filter((c) => c.type === "number");
  const categoricalCols = columns.filter((c) => c.type === "string");
  const dateCols = columns.filter((c) => c.type === "date");

  const activeCatCol = categoricalCols[0]?.name || "";

  const categoryValues = useMemo(() => {
    if (!activeCatCol) return [];
    const vals = [...new Set(parsedRows.map((r) => String(r[activeCatCol] ?? "Other")))];
    return vals.slice(0, 8);
  }, [parsedRows, activeCatCol]);

  // Apply both DashboardFilters and category pill filter
  const filteredRows = useMemo(() => {
    let rows = applyFilters(parsedRows, filters);
    if (activeFilter !== "All" && activeCatCol) {
      rows = rows.filter((r) => String(r[activeCatCol]) === activeFilter);
    }
    return rows;
  }, [parsedRows, filters, activeFilter, activeCatCol]);

  const kpis = useMemo(() => {
    return numericCols.slice(0, 4).map((col) => {
      const vals = filteredRows.map((r) => Number(r[col.name])).filter((n) => !isNaN(n));
      const sum = vals.reduce((a, b) => a + b, 0);
      const avg = vals.length ? sum / vals.length : 0;
      return { name: col.name, sum, avg, count: vals.length };
    });
  }, [numericCols, filteredRows]);

  const areaData = useMemo(() => {
    if (!dateCols[0] || numericCols.length < 1) return [];
    const sorted = [...filteredRows].sort(
      (a, b) => new Date(String(a[dateCols[0].name])).getTime() - new Date(String(b[dateCols[0].name])).getTime()
    );
    const grouped: Record<string, Record<string, number>> = {};
    sorted.forEach((r) => {
      const d = new Date(String(r[dateCols[0].name]));
      const key = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      if (!grouped[key]) grouped[key] = {};
      numericCols.slice(0, 2).forEach((col) => {
        grouped[key][col.name] = (grouped[key][col.name] || 0) + Number(r[col.name] || 0);
      });
    });
    return Object.entries(grouped).map(([date, vals]) => ({ date, ...vals }));
  }, [filteredRows, dateCols, numericCols]);

  const donutData = useMemo(() => {
    if (!activeCatCol) return [];
    const groups: Record<string, number> = {};
    filteredRows.forEach((r) => {
      const k = String(r[activeCatCol] ?? "Other");
      groups[k] = (groups[k] || 0) + 1;
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name, value }));
  }, [filteredRows, activeCatCol]);

  const stackedBarData = useMemo(() => {
    if (categoricalCols.length < 2 || !numericCols[0]) return [];
    const cat1 = categoricalCols[0].name;
    const cat2 = categoricalCols[1]?.name || cat1;
    const num = numericCols[0].name;
    const groups: Record<string, Record<string, number>> = {};
    const subCats = new Set<string>();
    filteredRows.forEach((r) => {
      const k1 = String(r[cat1] ?? "Other");
      const k2 = String(r[cat2] ?? "Other");
      subCats.add(k2);
      if (!groups[k1]) groups[k1] = {};
      groups[k1][k2] = (groups[k1][k2] || 0) + Number(r[num] || 0);
    });
    const subList = [...subCats].slice(0, 4);
    return Object.entries(groups).slice(0, 8).map(([name, vals]) => {
      const result: Record<string, unknown> = { name };
      subList.forEach((s) => { result[s] = (vals as any)[s] || 0; });
      return result;
    });
  }, [filteredRows, categoricalCols, numericCols]);

  const stackedSubCats = useMemo(() => {
    if (categoricalCols.length < 2) return [];
    const cat2 = categoricalCols[1]?.name || categoricalCols[0]?.name;
    return [...new Set(filteredRows.map((r) => String(r[cat2] ?? "Other")))].slice(0, 4);
  }, [filteredRows, categoricalCols]);

  const horizontalBarData = useMemo(() => {
    if (!activeCatCol || !numericCols[0]) return [];
    const groups: Record<string, number> = {};
    filteredRows.forEach((r) => {
      const k = String(r[activeCatCol] ?? "Other");
      groups[k] = (groups[k] || 0) + Number(r[numericCols[0].name] || 0);
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name, value }));
  }, [filteredRows, activeCatCol, numericCols]);

  if (subLoading || loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Trial expired — prompt to pay
  if (trialExpired) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-6 text-center px-4">
        <div className="h-20 w-20 rounded-full bg-destructive/10 flex items-center justify-center">
          <Timer className="h-10 w-10 text-destructive" />
        </div>
        <h2 className="text-2xl font-display font-bold">Trial Expired</h2>
        <p className="text-muted-foreground max-w-md">
          Your 7-day free trial has ended. Upgrade to continue using the Premium Dashboard.
        </p>
        <Button onClick={() => setPaymentOpen(true)} className="gap-2">
          <Crown className="h-4 w-4" /> Upgrade Now — ₹999/year
        </Button>
        <PaymentDialog open={paymentOpen} onOpenChange={setPaymentOpen} onSuccess={() => { refetch(); }} />
      </div>
    );
  }

  // Not premium — show locked screen
  if (!isPremium) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-6 text-center px-4">
        <div className="h-20 w-20 rounded-full bg-accent/10 flex items-center justify-center">
          <Lock className="h-10 w-10 text-accent" />
        </div>
        <h2 className="text-2xl font-display font-bold">Premium Dashboard</h2>
        <p className="text-muted-foreground max-w-md">
          Unlock the Power BI-style dashboard with KPI cards, interactive filters, donut charts, stacked bars, and time series analysis.
        </p>
        <div className="flex gap-3 flex-wrap justify-center">
          <Button
            variant="outline"
            onClick={async () => {
              await supabase.rpc("start_trial" as any);
              refetch();
            }}
            className="gap-2"
          >
            <Timer className="h-4 w-4" /> Start 7-Day Free Trial
          </Button>
          <Button onClick={() => setPaymentOpen(true)} className="gap-2">
            <Crown className="h-4 w-4" /> Upgrade Now — ₹999/year
          </Button>
        </div>
        <PaymentDialog open={paymentOpen} onOpenChange={setPaymentOpen} onSuccess={() => { refetch(); }} />
      </div>
    );
  }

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
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      {/* Trial banner */}
      {isTrialing && (
        <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-amber-500/30 bg-amber-50 dark:bg-amber-900/10">
          <div className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400">
            <Timer className="h-4 w-4 flex-shrink-0" />
            <span><strong>{trialDaysLeft} day{trialDaysLeft !== 1 ? "s" : ""}</strong> left on your free trial</span>
          </div>
          <Button size="sm" onClick={() => setPaymentOpen(true)} className="h-7 text-xs gap-1.5 flex-shrink-0">
            <Crown className="h-3 w-3" /> Upgrade ₹999/yr
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-foreground flex items-center gap-2">
            {currentDataset.name}
            <Badge className="bg-accent text-accent-foreground text-xs">
              {isTrialing ? "Trial" : "Premium"}
            </Badge>
          </h1>
          <p className="text-xs text-muted-foreground">{currentDataset.row_count} rows · {currentDataset.column_count} columns</p>
        </div>

        {/* Category pill filter */}
        {categoricalCols.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{activeCatCol}</span>
            <div className="flex gap-1.5 flex-wrap">
              <Button
                size="sm"
                variant={activeFilter === "All" ? "default" : "outline"}
                className="h-7 text-xs rounded-full px-3"
                onClick={() => setActiveFilter("All")}
              >All</Button>
              {categoryValues.map((val) => (
                <Button
                  key={val}
                  size="sm"
                  variant={activeFilter === val ? "default" : "outline"}
                  className="h-7 text-xs rounded-full px-3"
                  onClick={() => setActiveFilter(activeFilter === val ? "All" : val)}
                >{val}</Button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filter section */}
      <DashboardFilters filters={filters} setFilters={setFilters} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi, i) => {
          const Icon = KPI_ICONS[i % KPI_ICONS.length];
          return (
            <Card key={kpi.name} className="border shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[10px] sm:text-xs text-muted-foreground uppercase tracking-wider mb-1">{kpi.name}</p>
                    <p className="text-xl sm:text-2xl font-display font-bold">{formatCompact(kpi.sum)}</p>
                  </div>
                  <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${KPI_COLORS[i % KPI_COLORS.length]}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Avg: {formatCompact(kpi.avg)} · {kpi.count} records
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {donutData.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-display uppercase tracking-wider">Total by {activeCatCol}</CardTitle>
              <p className="text-[10px] text-muted-foreground">Distribution breakdown</p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={donutData} cx="50%" cy="50%" innerRadius={55} outerRadius={95} dataKey="value"
                    label={({ percent }) => `${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {donutData.map((_, j) => <Cell key={j} fill={COLORS[j % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="text-center -mt-2">
                <p className="text-2xl font-display font-bold">{donutData.length}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Categories</p>
              </div>
            </CardContent>
          </Card>
        )}

        {stackedBarData.length > 0 && stackedSubCats.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-display uppercase tracking-wider">{numericCols[0]?.name} Breakdown</CardTitle>
              <p className="text-[10px] text-muted-foreground">By {categoricalCols[1]?.name || categoricalCols[0]?.name}</p>
            </CardHeader>
            <CardContent>
              <div className="flex gap-3 mb-2 flex-wrap">
                {stackedSubCats.map((cat, i) => (
                  <div key={cat} className="flex items-center gap-1">
                    <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS[i] }} />
                    <span className="text-[10px] text-muted-foreground">{cat}</span>
                  </div>
                ))}
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stackedBarData} layout="vertical" barSize={16}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} width={70} />
                  <Tooltip contentStyle={tooltipStyle} />
                  {stackedSubCats.map((cat, i) => (
                    <Bar key={cat} dataKey={cat} stackId="a" fill={COLORS[i % COLORS.length]}
                      radius={i === stackedSubCats.length - 1 ? [0, 3, 3, 0] : undefined} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {areaData.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-display uppercase tracking-wider">{numericCols[0]?.name} Over Time</CardTitle>
              <p className="text-[10px] text-muted-foreground">Monthly trend</p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={areaData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  {numericCols.slice(0, 2).map((col, i) => (
                    <Area key={col.name} type="monotone" dataKey={col.name}
                      stroke={COLORS[i]} fill={COLORS[i]} fillOpacity={0.12} strokeWidth={2} />
                  ))}
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {horizontalBarData.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-display uppercase tracking-wider">Total {numericCols[0]?.name}</CardTitle>
              <p className="text-[10px] text-muted-foreground">By {activeCatCol}</p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={horizontalBarData} layout="vertical" barSize={20}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} width={80} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {horizontalBarData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-display uppercase tracking-wider">Column Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto max-h-[240px]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 px-2 text-muted-foreground font-medium">Column</th>
                    <th className="text-left py-2 px-2 text-muted-foreground font-medium">Type</th>
                    <th className="text-right py-2 px-2 text-muted-foreground font-medium">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {columns.map((col) => {
                    const summary = currentDataset.summary as Record<string, any> | null;
                    const stats = summary?.[col.name];
                    let detail = "—";
                    if (stats?.type === "number") detail = `Avg: ${Number(stats.avg).toFixed(1)}`;
                    else if (stats?.type === "date") detail = `${stats.min?.slice(0, 10)} → ${stats.max?.slice(0, 10)}`;
                    else if (stats?.uniqueCount) detail = `${stats.uniqueCount} unique`;
                    return (
                      <tr key={col.name} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-1.5 px-2 font-medium">{col.name}</td>
                        <td className="py-1.5 px-2">
                          <Badge variant="secondary" className="text-[10px]">{col.type}</Badge>
                        </td>
                        <td className="py-1.5 px-2 text-right text-muted-foreground">{detail}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <PaymentDialog open={paymentOpen} onOpenChange={setPaymentOpen} onSuccess={() => { refetch(); }} />
    </div>
  );
};

export default PremiumDashboard;
