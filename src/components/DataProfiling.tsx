import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, ResponsiveContainer, Cell } from "recharts";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

interface ColumnMeta { name: string; type: string; }

interface Props {
  rows: Record<string, unknown>[];
  columns: ColumnMeta[];
}

interface ColumnProfile {
  name: string;
  type: string;
  totalCount: number;
  nonNullCount: number;
  nullCount: number;
  nullPercent: number;
  uniqueCount: number;
  uniquePercent: number;
  // Numeric
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  stdDev?: number;
  q1?: number;
  q3?: number;
  // Categorical
  topValues?: { value: string; count: number }[];
  // Distribution mini chart
  distribution?: { name: string; value: number }[];
}

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

const DataProfiling = ({ rows, columns }: Props) => {
  const profiles = useMemo<ColumnProfile[]>(() => {
    return columns.map((col) => {
      const values = rows.map((r) => r[col.name]);
      const nonNull = values.filter((v) => v != null && v !== "");
      const totalCount = rows.length;
      const nonNullCount = nonNull.length;
      const nullCount = totalCount - nonNullCount;
      const nullPercent = totalCount > 0 ? (nullCount / totalCount) * 100 : 0;
      const uniqueValues = new Set(nonNull.map(String));
      const uniqueCount = uniqueValues.size;
      const uniquePercent = nonNullCount > 0 ? (uniqueCount / nonNullCount) * 100 : 0;

      const profile: ColumnProfile = {
        name: col.name,
        type: col.type,
        totalCount,
        nonNullCount,
        nullCount,
        nullPercent,
        uniqueCount,
        uniquePercent,
      };

      if (col.type === "number") {
        const nums = nonNull.map(Number).filter((n) => !isNaN(n)).sort((a, b) => a - b);
        if (nums.length > 0) {
          profile.min = nums[0];
          profile.max = nums[nums.length - 1];
          profile.mean = nums.reduce((a, b) => a + b, 0) / nums.length;
          profile.median = nums[Math.floor(nums.length / 2)];
          profile.q1 = nums[Math.floor(nums.length * 0.25)];
          profile.q3 = nums[Math.floor(nums.length * 0.75)];
          const mean = profile.mean;
          profile.stdDev = Math.sqrt(nums.reduce((sum, v) => sum + (v - mean) ** 2, 0) / nums.length);

          // Histogram bins
          const binCount = 10;
          const range = profile.max - profile.min;
          if (range > 0) {
            const binSize = range / binCount;
            const bins = Array.from({ length: binCount }, (_, i) => ({
              name: `${(profile.min! + i * binSize).toFixed(1)}`,
              value: 0,
            }));
            nums.forEach((n) => {
              const idx = Math.min(Math.floor((n - profile.min!) / binSize), binCount - 1);
              bins[idx].value++;
            });
            profile.distribution = bins;
          }
        }
      } else {
        // Top values for categorical
        const freq: Record<string, number> = {};
        nonNull.forEach((v) => {
          const k = String(v);
          freq[k] = (freq[k] || 0) + 1;
        });
        profile.topValues = Object.entries(freq)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([value, count]) => ({ value, count }));
        profile.distribution = profile.topValues.map((tv) => ({ name: tv.value, value: tv.count }));
      }

      return profile;
    });
  }, [rows, columns]);

  const dataQuality = useMemo(() => {
    const totalCells = rows.length * columns.length;
    const nullCells = profiles.reduce((sum, p) => sum + p.nullCount, 0);
    const completeness = totalCells > 0 ? ((totalCells - nullCells) / totalCells) * 100 : 100;
    const duplicateRows = rows.length - new Set(rows.map((r) => JSON.stringify(r))).size;
    return { completeness, duplicateRows, totalCells, nullCells };
  }, [rows, columns, profiles]);

  return (
    <div className="space-y-6">
      {/* Data Quality Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground">Completeness</p>
            <p className="text-2xl font-display font-bold text-foreground">{dataQuality.completeness.toFixed(1)}%</p>
            <Progress value={dataQuality.completeness} className="mt-2 h-1.5" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground">Total Rows</p>
            <p className="text-2xl font-display font-bold text-foreground">{rows.length.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground">Columns</p>
            <p className="text-2xl font-display font-bold text-foreground">{columns.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground">Duplicate Rows</p>
            <p className="text-2xl font-display font-bold text-foreground flex items-center justify-center gap-1">
              {dataQuality.duplicateRows === 0 ? (
                <><CheckCircle2 className="h-4 w-4 text-success" /> 0</>
              ) : (
                <><AlertTriangle className="h-4 w-4 text-warning" /> {dataQuality.duplicateRows}</>
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Column Profiles - Card list on mobile, table on desktop */}
      <div className="block sm:hidden space-y-3">
        {profiles.map((p) => (
          <Card key={p.name}>
            <CardContent className="p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm text-foreground">{p.name}</span>
                <Badge variant="secondary" className="text-xs">{p.type}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><span className="text-muted-foreground">Non-Null:</span> {p.nonNullCount}/{p.totalCount}</div>
                <div><span className="text-muted-foreground">Unique:</span> {p.uniqueCount} ({p.uniquePercent.toFixed(0)}%)</div>
              </div>
              {p.type === "number" && p.mean != null && (
                <div className="text-xs text-muted-foreground">
                  μ={p.mean.toFixed(2)} σ={p.stdDev?.toFixed(2)} [{p.min?.toFixed(1)} – {p.max?.toFixed(1)}]
                </div>
              )}
              {p.distribution && p.distribution.length > 0 && (
                <ResponsiveContainer width="100%" height={36}>
                  <BarChart data={p.distribution}>
                    <Bar dataKey="value" radius={[2, 2, 0, 0]}>
                      {p.distribution.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="hidden sm:block">
        <CardHeader>
          <CardTitle className="text-sm font-display">Column Profiles</CardTitle>
        </CardHeader>
        <CardContent className="overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Column</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Non-Null</TableHead>
                <TableHead>Unique</TableHead>
                <TableHead>Stats</TableHead>
                <TableHead className="w-[160px]">Distribution</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles.map((p) => (
                <TableRow key={p.name}>
                  <TableCell className="font-medium text-foreground">{p.name}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-xs">
                      {p.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-xs">{p.nonNullCount}/{p.totalCount}</span>
                      {p.nullPercent > 10 && (
                        <AlertTriangle className="h-3 w-3 text-warning" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">{p.uniqueCount} ({p.uniquePercent.toFixed(0)}%)</TableCell>
                  <TableCell className="text-xs">
                    {p.type === "number" && p.mean != null ? (
                      <div className="space-y-0.5">
                        <div>μ={p.mean.toFixed(2)} σ={p.stdDev?.toFixed(2)}</div>
                        <div className="text-muted-foreground">[{p.min?.toFixed(1)} – {p.max?.toFixed(1)}]</div>
                      </div>
                    ) : p.topValues ? (
                      <div className="space-y-0.5">
                        {p.topValues.slice(0, 3).map((tv) => (
                          <div key={tv.value} className="truncate max-w-[120px]">{tv.value}: {tv.count}</div>
                        ))}
                      </div>
                    ) : "–"}
                  </TableCell>
                  <TableCell>
                    {p.distribution && p.distribution.length > 0 && (
                      <ResponsiveContainer width="100%" height={36}>
                        <BarChart data={p.distribution}>
                          <Bar dataKey="value" radius={[2, 2, 0, 0]}>
                            {p.distribution.map((_, i) => (
                              <Cell key={i} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default DataProfiling;
