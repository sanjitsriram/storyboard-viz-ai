import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { BarChart3, PieChart as PieIcon, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--chart-6))",
];

interface ColumnMeta { name: string; type: string; }

interface Props {
  rows: Record<string, unknown>[];
  columns: ColumnMeta[];
}

const DataPreviewCharts = ({ rows, columns }: Props) => {
  const navigate = useNavigate();

  const numericCols = columns.filter((c) => c.type === "number");
  const categoricalCols = columns.filter((c) => c.type === "string");
  const dateCols = columns.filter((c) => c.type === "date");

  const barData = useMemo(() => {
    if (!categoricalCols[0] || !numericCols[0]) return [];
    const groups: Record<string, number> = {};
    rows.forEach((r) => {
      const key = String(r[categoricalCols[0].name] ?? "Other");
      groups[key] = (groups[key] || 0) + Number(r[numericCols[0].name] || 0);
    });
    return Object.entries(groups).slice(0, 10).map(([name, value]) => ({ name, value }));
  }, [rows, categoricalCols, numericCols]);

  const pieData = useMemo(() => {
    const col = categoricalCols[0];
    if (!col) return [];
    const groups: Record<string, number> = {};
    rows.forEach((r) => {
      const k = String(r[col.name] ?? "Other");
      groups[k] = (groups[k] || 0) + 1;
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, value]) => ({ name, value }));
  }, [rows, categoricalCols]);

  const areaData = useMemo(() => {
    if (!dateCols[0] || !numericCols[0]) return [];
    const sorted = [...rows].sort(
      (a, b) => new Date(String(a[dateCols[0].name])).getTime() - new Date(String(b[dateCols[0].name])).getTime()
    );
    return sorted.slice(0, 80).map((r) => ({
      date: new Date(String(r[dateCols[0].name])).toLocaleDateString(),
      value: Number(r[numericCols[0].name] || 0),
    }));
  }, [rows, dateCols, numericCols]);

  const hasCharts = barData.length > 0 || pieData.length > 0 || areaData.length > 0;
  if (!hasCharts) return null;

  const tooltipStyle = {
    background: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "8px",
    fontSize: 12,
    color: "hsl(var(--foreground))",
  };

  return (
    <Card className="mt-6">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg font-display">Quick Insights</CardTitle>
        <Button variant="outline" size="sm" onClick={() => navigate("/visualisation")}>
          View All Charts →
        </Button>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue={barData.length > 0 ? "bar" : pieData.length > 0 ? "pie" : "trend"}>
          <TabsList className="mb-4">
            {barData.length > 0 && (
              <TabsTrigger value="bar" className="gap-1.5">
                <BarChart3 className="h-3.5 w-3.5" /> Bar
              </TabsTrigger>
            )}
            {pieData.length > 0 && (
              <TabsTrigger value="pie" className="gap-1.5">
                <PieIcon className="h-3.5 w-3.5" /> Distribution
              </TabsTrigger>
            )}
            {areaData.length > 0 && (
              <TabsTrigger value="trend" className="gap-1.5">
                <TrendingUp className="h-3.5 w-3.5" /> Trend
              </TabsTrigger>
            )}
          </TabsList>

          {barData.length > 0 && (
            <TabsContent value="bar">
              <p className="text-xs text-muted-foreground mb-3">
                {numericCols[0]?.name} by {categoricalCols[0]?.name}
              </p>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </TabsContent>
          )}

          {pieData.length > 0 && (
            <TabsContent value="pie">
              <p className="text-xs text-muted-foreground mb-3">
                {categoricalCols[0]?.name} Distribution
              </p>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={95} innerRadius={45} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {pieData.map((_, j) => (
                      <Cell key={j} fill={COLORS[j % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </TabsContent>
          )}

          {areaData.length > 0 && (
            <TabsContent value="trend">
              <p className="text-xs text-muted-foreground mb-3">
                {numericCols[0]?.name} over {dateCols[0]?.name}
              </p>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={areaData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="value" stroke="hsl(var(--chart-1))" fill="hsl(var(--chart-1))" fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </TabsContent>
          )}
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default DataPreviewCharts;
