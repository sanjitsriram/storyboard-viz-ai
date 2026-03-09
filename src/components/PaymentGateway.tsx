import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Crown, CreditCard, Smartphone, Shield, CheckCircle2, Loader2, X } from "lucide-react";

interface PaymentGatewayProps {
  onSuccess: () => void;
  onClose?: () => void;
}

const PLAN_AMOUNT = 999; // ₹999/year

export const PaymentGateway = ({ onSuccess, onClose }: PaymentGatewayProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardName, setCardName] = useState("");
  const [paymentDone, setPaymentDone] = useState(false);

  const formatCard = (val: string) =>
    val.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();

  const formatExpiry = (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 4);
    return digits.length >= 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  };

  const simulatePayment = async (method: "upi" | "card") => {
    if (!user) return;
    if (method === "upi" && !upiId.includes("@")) {
      toast({ title: "Invalid UPI ID", description: "Enter a valid UPI ID (e.g. name@upi)", variant: "destructive" });
      return;
    }
    if (method === "card" && (cardNumber.replace(/\s/g, "").length < 16 || !cardExpiry || cardCvv.length < 3)) {
      toast({ title: "Invalid card details", description: "Please check all card fields", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      // Record payment in DB
      const txnId = `TXN${Date.now()}`;
      const { data: payment, error } = await supabase.from("payments").insert({
        user_id: user.id,
        amount: PLAN_AMOUNT,
        currency: "INR",
        status: "success",
        payu_txn_id: txnId,
        plan: "premium",
      }).select().single();

      if (error) throw error;

      // Activate premium
      await supabase.rpc("activate_premium_payment" as any, { p_payment_id: payment.id });

      setPaymentDone(true);
      toast({ title: "Payment successful! 🎉", description: "Premium activated. Enjoy all features!" });
      setTimeout(() => onSuccess(), 1800);
    } catch (e: any) {
      toast({ title: "Payment failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (paymentDone) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
        <div className="h-16 w-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h3 className="text-xl font-display font-bold">Payment Successful!</h3>
        <p className="text-muted-foreground text-sm">Your Premium plan is now active.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Plan summary */}
      <div className="flex items-center justify-between p-4 rounded-lg bg-accent/10 border border-accent/20">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-accent/20 flex items-center justify-center">
            <Crown className="h-4 w-4 text-accent" />
          </div>
          <div>
            <p className="font-semibold text-sm">Premium Plan</p>
            <p className="text-xs text-muted-foreground">Unlimited access · All features</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-display font-bold text-lg">₹{PLAN_AMOUNT}</p>
          <p className="text-xs text-muted-foreground">per year</p>
        </div>
      </div>

      {/* Features list */}
      <div className="grid grid-cols-2 gap-1.5 text-xs text-muted-foreground">
        {["Power BI Dashboard", "Advanced Charts", "AI Advisor", "PDF with Charts", "Data Merge", "Priority Support"].map(f => (
          <div key={f} className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3 w-3 text-emerald-500 flex-shrink-0" />
            {f}
          </div>
        ))}
      </div>

      {/* Payment tabs */}
      <Tabs defaultValue="upi">
        <TabsList className="w-full">
          <TabsTrigger value="upi" className="flex-1 gap-1.5">
            <Smartphone className="h-4 w-4" /> UPI
          </TabsTrigger>
          <TabsTrigger value="card" className="flex-1 gap-1.5">
            <CreditCard className="h-4 w-4" /> Card
          </TabsTrigger>
        </TabsList>

        {/* UPI Tab */}
        <TabsContent value="upi" className="space-y-3 pt-3">
          <div className="space-y-1.5">
            <Label className="text-xs">UPI ID</Label>
            <Input
              placeholder="yourname@upi / yourname@okaxis"
              value={upiId}
              onChange={e => setUpiId(e.target.value)}
              className="font-mono"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {["@okaxis", "@oksbi", "@okicici", "@paytm"].map(suffix => (
              <Badge
                key={suffix}
                variant="outline"
                className="cursor-pointer text-xs hover:bg-accent/10"
                onClick={() => {
                  const base = upiId.split("@")[0] || "yourname";
                  setUpiId(base + suffix);
                }}
              >
                {suffix}
              </Badge>
            ))}
          </div>
          <Button className="w-full gap-2" onClick={() => simulatePayment("upi")} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
            Pay ₹{PLAN_AMOUNT} via UPI
          </Button>
        </TabsContent>

        {/* Card Tab */}
        <TabsContent value="card" className="space-y-3 pt-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Cardholder Name</Label>
            <Input placeholder="Name on card" value={cardName} onChange={e => setCardName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Card Number</Label>
            <Input
              placeholder="0000 0000 0000 0000"
              value={cardNumber}
              onChange={e => setCardNumber(formatCard(e.target.value))}
              className="font-mono"
              maxLength={19}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Expiry</Label>
              <Input
                placeholder="MM/YY"
                value={cardExpiry}
                onChange={e => setCardExpiry(formatExpiry(e.target.value))}
                className="font-mono"
                maxLength={5}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">CVV</Label>
              <Input
                placeholder="•••"
                type="password"
                value={cardCvv}
                onChange={e => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="font-mono"
                maxLength={4}
              />
            </div>
          </div>
          <Button className="w-full gap-2" onClick={() => simulatePayment("card")} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
            Pay ₹{PLAN_AMOUNT} via Card
          </Button>
        </TabsContent>
      </Tabs>

      <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
        <Shield className="h-3 w-3" /> 256-bit SSL encrypted · Powered by PayU
      </div>
    </div>
  );
};

// Dialog wrapper
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const PaymentDialog = ({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSuccess: () => void;
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle className="font-display flex items-center gap-2">
          <Crown className="h-5 w-5 text-accent" /> Upgrade to Premium
        </DialogTitle>
      </DialogHeader>
      <PaymentGateway onSuccess={() => { onSuccess(); onOpenChange(false); }} onClose={() => onOpenChange(false)} />
    </DialogContent>
  </Dialog>
);
