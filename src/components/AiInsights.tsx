import { useState } from "react";
import { useData } from "@/contexts/DataContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Send, Lightbulb, AlertTriangle, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ColumnMeta { name: string; type: string; }

const QUICK_PROMPTS = [
  { label: "Key Insights", prompt: "Analyze this dataset and provide the top 5 key insights. Look for patterns, anomalies, and noteworthy trends.", icon: Lightbulb },
  { label: "Outlier Detection", prompt: "Identify any outliers or anomalies in the numeric columns. Explain why they're unusual and what they might indicate.", icon: AlertTriangle },
  { label: "Trend Analysis", prompt: "Analyze trends in this data. Are there any upward/downward patterns? What predictions can you make?", icon: TrendingUp },
];

const AiInsights = () => {
  const { currentDataset, parsedRows } = useData();
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];

  const buildDataContext = () => {
    const colInfo = columns.map((c) => `${c.name} (${c.type})`).join(", ");
    const sampleRows = parsedRows.slice(0, 10).map((r) => JSON.stringify(r)).join("\n");
    
    // Compute quick stats for numeric columns
    const numericStats = columns
      .filter((c) => c.type === "number")
      .map((c) => {
        const vals = parsedRows.map((r) => Number(r[c.name])).filter((n) => !isNaN(n));
        if (!vals.length) return null;
        const sorted = [...vals].sort((a, b) => a - b);
        return `${c.name}: min=${sorted[0]}, max=${sorted[sorted.length - 1]}, avg=${(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)}, count=${vals.length}`;
      })
      .filter(Boolean)
      .join("\n");

    return `Dataset: ${currentDataset?.name}
Rows: ${parsedRows.length}, Columns: ${columns.length}
Column types: ${colInfo}

Numeric stats:
${numericStats}

Sample data (first 10 rows):
${sampleRows}`;
  };

  const askAI = async (prompt: string) => {
    if (!currentDataset) return;
    setLoading(true);
    setResponse("");

    try {
      const { data, error } = await supabase.functions.invoke("ai-advisor", {
        body: {
          messages: [{ role: "user", content: prompt }],
          dataContext: buildDataContext(),
        },
      });

      if (error) throw error;
      if (data?.error) {
        toast({ title: "AI Error", description: data.error, variant: "destructive" });
        return;
      }

      setResponse(data.content);
    } catch (err: any) {
      toast({ title: "Failed to get insights", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = () => {
    if (query.trim()) askAI(query.trim());
  };

  return (
    <div className="space-y-6">
      {/* Quick prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((qp) => (
          <Button
            key={qp.label}
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => askAI(qp.prompt)}
            disabled={loading}
          >
            <qp.icon className="h-3.5 w-3.5" />
            {qp.label}
          </Button>
        ))}
      </div>

      {/* Custom query */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Ask AI About Your Data
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-2">
            <Textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="E.g., What are the top performing categories?"
              className="min-h-[60px] sm:min-h-[60px] resize-none flex-1"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
            />
            <Button onClick={handleSubmit} disabled={loading || !query.trim()} size="icon" className="h-10 w-10 sm:h-auto sm:w-auto self-end sm:self-stretch">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Response */}
      {(loading || response) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-display flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              AI Analysis
              {loading && <Badge variant="secondary" className="text-xs">Thinking...</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-3 py-8 justify-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                <p>Analyzing your data...</p>
              </div>
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-foreground text-sm leading-relaxed">
                {response}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AiInsights;
