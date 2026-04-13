import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/DataContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Users, Send, Check, X, Mail, Layers } from "lucide-react";
import { Tables } from "@/integrations/supabase/types";
import { useNavigate } from "react-router-dom";

type Collaboration = Tables<"collaborations">;

const CollaborationPage = () => {
  const { user } = useAuth();
  const { currentDataset } = useData();
  const [email, setEmail] = useState("");
  const [sentRequests, setSentRequests] = useState<Collaboration[]>([]);
  const [receivedRequests, setReceivedRequests] = useState<Collaboration[]>([]);
  const [sending, setSending] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    // Sent
    supabase
      .from("collaborations")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setSentRequests(data); });
    // Received - query by email since collaborator_id may not be set yet
    supabase
      .from("collaborations")
      .select("*")
      .eq("collaborator_email", user.email ?? "")
      .order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setReceivedRequests(data); });
  }, [user]);

  const sendInvite = async () => {
    if (!email || !currentDataset || !user) return;
    setSending(true);
    const { error } = await supabase.from("collaborations").insert({
      dataset_id: currentDataset.id,
      owner_id: user.id,
      collaborator_email: email,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Invite sent!", description: `Sent to ${email}` });
      setEmail("");
      // Refresh
      const { data } = await supabase.from("collaborations").select("*").eq("owner_id", user.id);
      if (data) setSentRequests(data);
    }
    setSending(false);
  };

  const respond = async (id: string, status: "accepted" | "rejected") => {
    await supabase.from("collaborations").update({ status }).eq("id", id);
    setReceivedRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r))
    );
    toast({ title: status === "accepted" ? "Accepted!" : "Rejected" });
  };

  const statusColor = (s: string) => {
    if (s === "accepted") return "bg-success/20 text-success";
    if (s === "rejected") return "bg-destructive/20 text-destructive";
    return "bg-muted text-muted-foreground";
  };

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 animate-fade-in">
      <h1 className="text-xl sm:text-2xl font-display font-bold flex items-center gap-2">
        <Users className="h-5 w-5 sm:h-6 sm:w-6" /> Collaboration
      </h1>

      {/* Send invite */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-display flex items-center gap-2">
            <Mail className="h-5 w-5" /> Share Dashboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          {currentDataset ? (
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <Input
                placeholder="Enter email address..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
              />
              <Button onClick={sendInvite} disabled={sending || !email} className="gap-2">
                <Send className="h-4 w-4" /> Send Invite
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              <button onClick={() => navigate("/upload")} className="text-primary hover:underline">
                Upload a dataset
              </button>{" "}
              first to share it with collaborators.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Sent */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-display">Sent Invites</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {sentRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invites sent yet.</p>
            ) : (
              sentRequests.map((r) => (
                <div key={r.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div>
                    <p className="text-sm font-medium">{r.collaborator_email}</p>
                    <p className="text-xs text-muted-foreground">Dataset: {r.dataset_id.slice(0, 8)}...</p>
                  </div>
                  <Badge className={statusColor(r.status)}>{r.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Received */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-display">Received Invites</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {receivedRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invites received.</p>
            ) : (
              receivedRequests.map((r) => (
                <div key={r.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div>
                    <p className="text-sm font-medium">From: {r.owner_id.slice(0, 8)}...</p>
                    <p className="text-xs text-muted-foreground">Dataset: {r.dataset_id.slice(0, 8)}...</p>
                  </div>
                  {r.status === "pending" ? (
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => respond(r.id, "accepted")} className="gap-1">
                        <Check className="h-3 w-3" /> Accept
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => respond(r.id, "rejected")} className="gap-1">
                        <X className="h-3 w-3" /> Reject
                      </Button>
                    </div>
                  ) : (
                    <Badge className={statusColor(r.status)}>{r.status}</Badge>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CollaborationPage;
