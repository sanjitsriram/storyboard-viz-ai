import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { User, Crown, Shield, LogOut, Globe, Lock, Timer, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PaymentDialog } from "@/components/PaymentGateway";

const Settings = () => {
  const { user, signOut } = useAuth();
  const { tier, isPremium, isTrialing, trialDaysLeft, trialExpired, paymentStatus, refetch } = useSubscription();
  const [displayName, setDisplayName] = useState("");
  const [language, setLanguage] = useState("en");
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          setDisplayName(data.display_name || "");
          setLanguage(data.language_preference || "en");
        }
      });
  }, [user]);

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    await supabase.from("profiles").update({ display_name: displayName, language_preference: language }).eq("user_id", user.id);
    toast({ title: "Profile updated!" });
    setSaving(false);
  };

  const changePassword = async () => {
    if (newPassword.length < 6) {
      toast({ title: "Password too short", variant: "destructive" });
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Password changed!" });
      setNewPassword("");
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const startTrial = async () => {
    await supabase.rpc("start_trial" as any);
    toast({ title: "7-day free trial started!", description: "Enjoy full Premium access." });
    refetch();
  };

  const initials = displayName ? displayName.slice(0, 2).toUpperCase() : (user?.email?.slice(0, 2).toUpperCase() || "U");

  const planBadge = () => {
    if (trialExpired) return <Badge variant="destructive">Trial Expired</Badge>;
    if (isTrialing) return <Badge className="bg-amber-500 text-white">{trialDaysLeft}d Trial</Badge>;
    if (isPremium) return <Badge><Crown className="h-3 w-3 mr-1" />Premium</Badge>;
    return <Badge variant="secondary">Free Plan</Badge>;
  };

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 animate-fade-in max-w-3xl">
      <h1 className="text-xl sm:text-2xl font-display font-bold">Settings</h1>

      {/* Profile */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
            <Avatar className="h-12 w-12 sm:h-16 sm:w-16">
              <AvatarFallback className="bg-primary text-primary-foreground text-lg font-display">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-lg font-display">{displayName || user?.email}</CardTitle>
              <CardDescription>{user?.email}</CardDescription>
              <div className="mt-1">{planBadge()}</div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Display Name</Label>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={user?.email || ""} disabled />
            </div>
          </div>
          <Button onClick={saveProfile} disabled={saving}>{saving ? "Saving..." : "Save Profile"}</Button>
        </CardContent>
      </Card>

      {/* General */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display flex items-center gap-2">
            <Globe className="h-4 w-4" /> General
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Language Preference</Label>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="es">Español</SelectItem>
                <SelectItem value="fr">Français</SelectItem>
                <SelectItem value="de">Deutsch</SelectItem>
                <SelectItem value="ja">日本語</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between">
            <Label>Email Notifications</Label>
            <Switch />
          </div>
        </CardContent>
      </Card>

      {/* Subscription */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display flex items-center gap-2">
            <Crown className="h-4 w-4" /> Subscription & Billing
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Current status */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
            <div>
              <p className="font-medium text-sm">
                {trialExpired ? "Trial Expired" : isTrialing ? `Free Trial — ${trialDaysLeft} days left` : isPremium ? "Premium Plan" : "Free Plan"}
              </p>
              <p className="text-xs text-muted-foreground">
                {trialExpired ? "Upgrade to keep using premium features"
                  : isTrialing ? "Full access during trial period"
                  : isPremium ? "Full access to all features"
                  : "Basic features only"}
              </p>
            </div>
            {planBadge()}
          </div>

          {/* Actions */}
          {!isPremium && !isTrialing && !trialExpired && (
            <div className="flex flex-col sm:flex-row gap-3">
              <Button variant="outline" className="gap-2 flex-1" onClick={startTrial}>
                <Timer className="h-4 w-4" /> Start 7-Day Free Trial
              </Button>
              <Button className="gap-2 flex-1" onClick={() => setPaymentOpen(true)}>
                <Crown className="h-4 w-4" /> Upgrade — ₹999/year
              </Button>
            </div>
          )}

          {(isTrialing || trialExpired) && (
            <Button className="gap-2 w-full sm:w-auto" onClick={() => setPaymentOpen(true)}>
              <Crown className="h-4 w-4" /> Upgrade to Premium — ₹999/year
            </Button>
          )}

          {isPremium && !isTrialing && (
            <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              You have full premium access. Enjoy all features!
            </div>
          )}

          {/* Features list */}
          <div className="grid grid-cols-2 gap-1.5 text-xs text-muted-foreground pt-1">
            {["Power BI Dashboard", "Advanced Charts", "AI Advisor", "PDF with Charts", "Data Merge", "Priority Support"].map(f => (
              <div key={f} className="flex items-center gap-1.5">
                <CheckCircle2 className={`h-3 w-3 flex-shrink-0 ${isPremium || isTrialing ? "text-emerald-500" : "text-muted-foreground/40"}`} />
                {f}
              </div>
            ))}
          </div>

          {/* Test toggle (dev only) */}
          <div className="pt-2 border-t border-border">
            <p className="text-[10px] text-muted-foreground mb-2">Developer Testing</p>
            <Button
              variant="outline"
              size="sm"
              className="text-xs gap-1.5"
              onClick={async () => {
                await supabase.rpc("toggle_premium" as any);
                toast({ title: isPremium ? "Switched to Free" : "Premium activated (test)!" });
                refetch();
              }}
            >
              <Crown className="h-3 w-3 text-accent" />
              {isPremium ? "Switch to Free (Test)" : "Activate Premium (Test)"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display flex items-center gap-2">
            <Shield className="h-4 w-4" /> Privacy & Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Change Password</Label>
            <div className="flex flex-col sm:flex-row gap-3">
              <Input
                type="password"
                placeholder="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Button onClick={changePassword} variant="outline">
                <Lock className="h-4 w-4 mr-2" /> Change
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Label>Two-Step Verification</Label>
            <Badge variant="secondary">Coming Soon</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Logout */}
      <Card>
        <CardContent className="pt-6">
          <Button variant="destructive" onClick={handleSignOut} className="gap-2">
            <LogOut className="h-4 w-4" /> Sign Out
          </Button>
        </CardContent>
      </Card>

      <PaymentDialog open={paymentOpen} onOpenChange={setPaymentOpen} onSuccess={() => { refetch(); }} />
    </div>
  );
};

export default Settings;
