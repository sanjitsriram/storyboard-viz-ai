import { useState, useEffect, useCallback } from "react";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Save, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const ReadmeGenerator = () => {
  const { currentDataset } = useData();
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [noteId, setNoteId] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!currentDataset || !user) return;
    supabase
      .from("readme_notes")
      .select("*")
      .eq("dataset_id", currentDataset.id)
      .eq("user_id", user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          setContent(data.content || "");
          setNoteId(data.id);
        }
      });
  }, [currentDataset, user]);

  const save = useCallback(async () => {
    if (!currentDataset || !user) return;
    setSaving(true);
    if (noteId) {
      await supabase.from("readme_notes").update({ content }).eq("id", noteId);
    } else {
      const { data } = await supabase
        .from("readme_notes")
        .insert({ dataset_id: currentDataset.id, user_id: user.id, content })
        .select()
        .single();
      if (data) setNoteId(data.id);
    }
    toast({ title: "Saved!" });
    setSaving(false);
  }, [content, noteId, currentDataset, user]);

  // Auto-save every 5 seconds
  useEffect(() => {
    if (!content || !currentDataset) return;
    const timer = setTimeout(() => save(), 5000);
    return () => clearTimeout(timer);
  }, [content, save]);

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
    <div className="p-3 sm:p-6 space-y-3 sm:space-y-4 animate-fade-in h-full flex flex-col">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold flex items-center gap-2">
            <FileText className="h-5 w-5 sm:h-6 sm:w-6" /> ReadMe Notes
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Write notes about "{currentDataset.name}"
          </p>
        </div>
        <Button onClick={save} disabled={saving} variant="outline" size="sm" className="gap-2">
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>

      <Card className="flex-1">
        <CardContent className="p-0 h-full">
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your notes here... Describe data sources, methodology, key findings, observations..."
            className="h-full min-h-[500px] border-0 resize-none focus-visible:ring-0 text-sm leading-relaxed p-6 font-mono"
          />
        </CardContent>
      </Card>
    </div>
  );
};

export default ReadmeGenerator;
