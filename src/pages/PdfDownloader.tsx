import { useState, useRef, useCallback } from "react";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Crown, Lock, FileText, Layers, BarChart3 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useNavigate } from "react-router-dom";
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, AreaChart, Area,
} from "recharts";

interface ColumnMeta { name: string; type: string; }

const COLORS = ["#2962FF", "#00C853", "#FFB300", "#7C4DFF", "#FF1744", "#00BFA5"];

// Helper: render a Recharts SVG to canvas, then to image data URL
const svgToImage = (svgEl: SVGSVGElement, width: number, height: number): Promise<string> => {
  return new Promise((resolve) => {
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(2, 2);
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
  });
};

const PdfDownloader = () => {
  const { currentDataset, parsedRows } = useData();
  const { user } = useAuth();
  const { isPremium } = useSubscription();
  const [downloading, setDownloading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const columns = (currentDataset?.columns as unknown as ColumnMeta[]) || [];
  const numericCols = columns.filter((c) => c.type === "number");
  const categoricalCols = columns.filter((c) => c.type === "string");
  const dateCols = columns.filter((c) => c.type === "date");

  // Compute chart data
  const activeNumeric = numericCols[0]?.name || "";
  const activeCategory = categoricalCols[0]?.name || "";

  const barData = (() => {
    if (!activeCategory || !activeNumeric) return [];
    const groups: Record<string, number> = {};
    parsedRows.forEach((r) => {
      const key = String(r[activeCategory] ?? "Other");
      groups[key] = (groups[key] || 0) + Number(r[activeNumeric] || 0);
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, value]) => ({ name, value }));
  })();

  const pieData = (() => {
    if (!activeCategory) return [];
    const groups: Record<string, number> = {};
    parsedRows.forEach((r) => {
      const k = String(r[activeCategory] ?? "Other");
      groups[k] = (groups[k] || 0) + 1;
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, value]) => ({ name, value }));
  })();

  const areaData = (() => {
    if (!dateCols[0] || !activeNumeric) return [];
    const sorted = [...parsedRows].sort(
      (a, b) => new Date(String(a[dateCols[0].name])).getTime() - new Date(String(b[dateCols[0].name])).getTime()
    );
    return sorted.slice(0, 100).map((r) => ({
      date: new Date(String(r[dateCols[0].name])).toLocaleDateString(),
      value: Number(r[activeNumeric] || 0),
    }));
  })();

  const generatePdf = useCallback(async (includeReadme: boolean) => {
    if (!currentDataset) return;
    setDownloading(true);

    // Wait for hidden charts to render
    await new Promise((r) => setTimeout(r, 500));

    const doc = new jsPDF();
    const colNames = columns.map((c) => c.name);

    // Title page
    doc.setFontSize(22);
    doc.setTextColor(41, 98, 255);
    doc.text("DataVision Report", 14, 22);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(13);
    doc.text(currentDataset.name, 14, 32);
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`${currentDataset.row_count} rows · ${currentDataset.column_count} columns · Generated: ${new Date().toLocaleDateString()}`, 14, 39);

    // Summary stats
    let y = 52;
    doc.setFontSize(15);
    doc.setTextColor(0, 0, 0);
    doc.text("Summary Statistics", 14, y);
    y += 8;
    const summary = currentDataset.summary as Record<string, any> | null;
    if (summary) {
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);
      for (const [col, stats] of Object.entries(summary)) {
        if (y > 270) { doc.addPage(); y = 20; }
        if (stats.type === "number") {
          doc.text(`${col}: Sum=${Number(stats.sum).toLocaleString()}, Avg=${Number(stats.avg).toFixed(2)}, Min=${stats.min}, Max=${stats.max}`, 14, y);
        } else if (stats.type === "date") {
          doc.text(`${col}: From ${stats.min?.slice(0, 10)} to ${stats.max?.slice(0, 10)}`, 14, y);
        } else {
          doc.text(`${col}: ${stats.uniqueCount} unique values`, 14, y);
        }
        y += 6;
      }
    }

    // Charts page
    const container = chartContainerRef.current;
    if (container) {
      const svgs = container.querySelectorAll("svg");
      if (svgs.length > 0) {
        doc.addPage();
        doc.setFontSize(15);
        doc.setTextColor(0, 0, 0);
        doc.text("Charts & Visualizations", 14, 20);

        let chartY = 30;
        for (let i = 0; i < svgs.length; i++) {
          try {
            const svg = svgs[i] as SVGSVGElement;
            const rect = svg.getBoundingClientRect();
            const imgData = await svgToImage(svg, rect.width, rect.height);
            const imgWidth = 180;
            const imgHeight = (rect.height / rect.width) * imgWidth;
            if (chartY + imgHeight > 275) { doc.addPage(); chartY = 20; }
            doc.addImage(imgData, "PNG", 14, chartY, imgWidth, imgHeight);
            chartY += imgHeight + 10;
          } catch { /* skip failed chart */ }
        }
      }
    }

    // Data table (first 50 rows)
    doc.addPage();
    doc.setFontSize(15);
    doc.setTextColor(0, 0, 0);
    doc.text("Data Preview", 14, 20);
    const tableRows = parsedRows.slice(0, 50).map((r) => colNames.map((c) => String(r[c] ?? "")));
    autoTable(doc, {
      head: [colNames],
      body: tableRows,
      startY: 28,
      styles: { fontSize: 7 },
      headStyles: { fillColor: [41, 98, 255] },
    });

    // ReadMe notes (premium)
    if (includeReadme) {
      const { data: note } = await supabase
        .from("readme_notes")
        .select("content")
        .eq("dataset_id", currentDataset.id)
        .eq("user_id", user!.id)
        .single();
      if (note?.content) {
        doc.addPage();
        doc.setFontSize(15);
        doc.setTextColor(0, 0, 0);
        doc.text("ReadMe Notes", 14, 20);
        doc.setFontSize(10);
        doc.setTextColor(60, 60, 60);
        const lines = doc.splitTextToSize(note.content, 180);
        doc.text(lines, 14, 30);
      }
    }

    doc.save(`${currentDataset.name}_report.pdf`);
    toast({ title: "PDF downloaded with charts!" });
    setDownloading(false);
  }, [currentDataset, columns, parsedRows, user, toast]);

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
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 animate-fade-in">
      <h1 className="text-xl sm:text-2xl font-display font-bold">PDF Downloader</h1>
      <p className="text-xs sm:text-sm text-muted-foreground">Export your dashboard and data as a professional PDF report with charts.</p>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
        {/* Standard PDF */}
        <Card className="hover:border-primary/50 transition-colors">
          <CardHeader>
            <CardTitle className="text-lg font-display flex items-center gap-2">
              <Download className="h-5 w-5" /> Standard Report
            </CardTitle>
            <CardDescription>Summary, statistics, charts, and data preview</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary" className="mb-4">Free</Badge>
            <Button onClick={() => generatePdf(false)} disabled={downloading} className="w-full gap-2">
              <BarChart3 className="h-4 w-4" />
              {downloading ? "Generating..." : "Download PDF with Charts"}
            </Button>
          </CardContent>
        </Card>

        {/* Premium PDF with ReadMe */}
        <Card className={`transition-colors ${isPremium ? "hover:border-accent/50" : "opacity-80"}`}>
          <CardHeader>
            <CardTitle className="text-lg font-display flex items-center gap-2">
              <FileText className="h-5 w-5" /> Full Report with ReadMe
              <Crown className="h-4 w-4 text-accent" />
            </CardTitle>
            <CardDescription>Includes everything plus your ReadMe notes</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge className="mb-4 bg-accent text-accent-foreground">Premium</Badge>
            {isPremium ? (
              <Button onClick={() => generatePdf(true)} disabled={downloading} className="w-full">
                {downloading ? "Generating..." : "Download Full PDF"}
              </Button>
            ) : (
              <div className="space-y-2">
                <Button disabled className="w-full gap-2">
                  <Lock className="h-4 w-4" /> Upgrade to Premium
                </Button>
                <p className="text-xs text-muted-foreground text-center">
                  Upgrade your plan to include ReadMe notes in PDF exports
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Hidden chart container for PDF rendering */}
      <div ref={chartContainerRef} className="absolute -left-[9999px] top-0" style={{ width: 600, background: "#fff" }}>
        {barData.length > 0 && (
          <BarChart width={560} height={300} data={barData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {barData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        )}
        {pieData.length > 0 && (
          <PieChart width={560} height={300}>
            <Pie data={pieData} cx="50%" cy="50%" outerRadius={110} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
              {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip />
          </PieChart>
        )}
        {areaData.length > 0 && (
          <AreaChart width={560} height={280} data={areaData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip />
            <Area type="monotone" dataKey="value" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.2} />
          </AreaChart>
        )}
      </div>
    </div>
  );
};

export default PdfDownloader;
