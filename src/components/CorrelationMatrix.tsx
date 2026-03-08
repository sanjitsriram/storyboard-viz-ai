import { useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Grid3X3 } from "lucide-react";

interface ColumnMeta { name: string; type: string; }

const CorrelationMatrix = () => {
  const { currentDataset, parsedRows } = useData();
  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];
  const numericCols = columns.filter((c) => c.type === "number").slice(0, 12);

  const matrix = useMemo(() => {
    if (numericCols.length < 2) return null;

    const data: Record<string, number[]> = {};
    numericCols.forEach((c) => {
      data[c.name] = parsedRows.map((r) => Number(r[c.name])).filter((n) => !isNaN(n));
    });

    const correlate = (a: number[], b: number[]) => {
      const n = Math.min(a.length, b.length);
      if (n < 2) return 0;
      const meanA = a.slice(0, n).reduce((s, v) => s + v, 0) / n;
      const meanB = b.slice(0, n).reduce((s, v) => s + v, 0) / n;
      let num = 0, denA = 0, denB = 0;
      for (let i = 0; i < n; i++) {
        const da = a[i] - meanA;
        const db = b[i] - meanB;
        num += da * db;
        denA += da * da;
        denB += db * db;
      }
      const den = Math.sqrt(denA * denB);
      return den === 0 ? 0 : num / den;
    };

    const result: number[][] = [];
    numericCols.forEach((_, i) => {
      result[i] = [];
      numericCols.forEach((_, j) => {
        result[i][j] = correlate(data[numericCols[i].name], data[numericCols[j].name]);
      });
    });
    return result;
  }, [parsedRows, numericCols]);

  if (!matrix || numericCols.length < 2) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">
          <Grid3X3 className="h-12 w-12 mx-auto mb-3" />
          <p>Need at least 2 numeric columns for correlation matrix.</p>
        </CardContent>
      </Card>
    );
  }

  const getColor = (val: number) => {
    const abs = Math.abs(val);
    if (val > 0) return `hsl(160, ${Math.round(abs * 84)}%, ${Math.round(95 - abs * 50)}%)`;
    return `hsl(0, ${Math.round(abs * 84)}%, ${Math.round(95 - abs * 50)}%)`;
  };

  const getTextColor = (val: number) => Math.abs(val) > 0.6 ? "hsl(0, 0%, 100%)" : "hsl(var(--foreground))";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-display flex items-center gap-2">
          <Grid3X3 className="h-4 w-4 text-primary" /> Correlation Matrix
        </CardTitle>
      </CardHeader>
      <CardContent className="overflow-auto">
        <div className="inline-block min-w-full">
          <table className="border-collapse">
            <thead>
              <tr>
                <th className="p-1.5 text-xs text-muted-foreground" />
                {numericCols.map((c) => (
                  <th key={c.name} className="p-1.5 text-xs text-muted-foreground font-medium max-w-[80px] truncate -rotate-45 origin-left h-[60px] text-left">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {numericCols.map((rowCol, i) => (
                <tr key={rowCol.name}>
                  <td className="p-1.5 text-xs text-muted-foreground font-medium whitespace-nowrap text-right pr-3">
                    {rowCol.name}
                  </td>
                  {numericCols.map((_, j) => {
                    const val = matrix[i][j];
                    return (
                      <Tooltip key={j}>
                        <TooltipTrigger asChild>
                          <td
                            className="p-0 w-10 h-10 sm:w-12 sm:h-12 text-center text-[10px] sm:text-xs font-mono cursor-default transition-transform hover:scale-110 rounded-sm"
                            style={{ backgroundColor: getColor(val), color: getTextColor(val) }}
                          >
                            {val.toFixed(2)}
                          </td>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">{rowCol.name} × {numericCols[j].name}: <strong>{val.toFixed(4)}</strong></p>
                          <p className="text-xs text-muted-foreground">
                            {Math.abs(val) > 0.7 ? "Strong" : Math.abs(val) > 0.4 ? "Moderate" : "Weak"}{" "}
                            {val > 0 ? "positive" : "negative"} correlation
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {/* Legend */}
          <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
            <span>-1</span>
            <div className="flex h-3 flex-1 max-w-[200px] rounded-sm overflow-hidden">
              {Array.from({ length: 20 }, (_, i) => {
                const val = -1 + (i / 19) * 2;
                return <div key={i} className="flex-1" style={{ backgroundColor: getColor(val) }} />;
              })}
            </div>
            <span>+1</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default CorrelationMatrix;
