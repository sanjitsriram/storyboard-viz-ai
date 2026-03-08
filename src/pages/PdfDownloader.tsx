import { useState } from "react";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Crown, Lock, FileText, Layers } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useNavigate } from "react-router-dom";

interface ColumnMeta { name: string; type: string; }

const PdfDownloader = () => {
  const { currentDataset, parsedRows } = useData();
  const { user } = useAuth();
  const { isPremium } = useSubscription();
  const [downloading, setDownloading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const generatePdf = async (includeReadme: boolean) => {
    if (!currentDataset) return;
    setDownloading(true);

    const doc = new jsPDF();
    const columns = (currentDataset.columns as unknown as ColumnMeta[]) || [];

    // Title
    doc.setFontSize(20);
    doc.text("DataVision Report", 14, 20);
    doc.setFontSize(12);
    doc.text(currentDataset.name, 14, 30);
    doc.setFontSize(10);
    doc.text(`${currentDataset.row_count} rows · ${currentDataset.column_count} columns`, 14, 37);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 43);

    // Summary stats
    let y = 55;
    doc.setFontSize(14);
    doc.text("Summary Statistics", 14, y);
    y += 8;

    const summary = currentDataset.summary as Record<string, any> | null;
    if (summary) {
      doc.setFontSize(9);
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

    // Data table (first 50 rows)
    doc.addPage();
    doc.setFontSize(14);
    doc.text("Data Preview", 14, 20);

    const colNames = columns.map((c) => c.name);
    const tableRows = parsedRows.slice(0, 50).map((r) => colNames.map((c) => String(r[c] ?? "")));

    autoTable(doc, {
      head: [colNames],
      body: tableRows,
      startY: 28,
      styles: { fontSize: 7 },
      headStyles: { fillColor: [41, 98, 255] },
    });

    // ReadMe notes
    if (includeReadme) {
      const { data: note } = await supabase
        .from("readme_notes")
        .select("content")
        .eq("dataset_id", currentDataset.id)
        .eq("user_id", user!.id)
        .single();

      if (note?.content) {
        doc.addPage();
        doc.setFontSize(14);
        doc.text("ReadMe Notes", 14, 20);
        doc.setFontSize(10);
        const lines = doc.splitTextToSize(note.content, 180);
        doc.text(lines, 14, 30);
      }
    }

    doc.save(`${currentDataset.name}_report.pdf`);
    toast({ title: "PDF downloaded!" });
    setDownloading(false);
  };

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
      <p className="text-xs sm:text-sm text-muted-foreground">Export your dashboard and data as a professional PDF report.</p>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
        {/* Standard PDF */}
        <Card className="hover:border-primary/50 transition-colors">
          <CardHeader>
            <CardTitle className="text-lg font-display flex items-center gap-2">
              <Download className="h-5 w-5" /> Standard Report
            </CardTitle>
            <CardDescription>Dashboard summary, statistics, and data preview</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary" className="mb-4">Free</Badge>
            <Button onClick={() => generatePdf(false)} disabled={downloading} className="w-full">
              {downloading ? "Generating..." : "Download PDF"}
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
    </div>
  );
};

export default PdfDownloader;
