import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface SubscriptionData {
  tier: "free" | "premium";
  payment_status: string | null;
  trial_ends_at: string | null;
}

export const useSubscription = () => {
  const { user } = useAuth();
  const [data, setData] = useState<SubscriptionData>({
    tier: "free",
    payment_status: null,
    trial_ends_at: null,
  });
  const [loading, setLoading] = useState(true);

  const refetch = async () => {
    if (!user) return;
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("tier, payment_status, trial_ends_at")
      .eq("user_id", user.id)
      .single();
    if (sub) {
      setData({
        tier: sub.tier,
        payment_status: sub.payment_status ?? null,
        trial_ends_at: sub.trial_ends_at ?? null,
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    refetch();
  }, [user]);

  const isTrialing = data.payment_status === "trial" && data.trial_ends_at
    ? new Date(data.trial_ends_at) > new Date()
    : false;

  const trialExpired = data.payment_status === "trial" && data.trial_ends_at
    ? new Date(data.trial_ends_at) <= new Date()
    : false;

  const trialDaysLeft = data.trial_ends_at
    ? Math.max(0, Math.ceil((new Date(data.trial_ends_at).getTime() - Date.now()) / 86400000))
    : 0;

  const isPremium = data.tier === "premium" && !trialExpired;

  return {
    tier: data.tier,
    isPremium,
    isTrialing,
    trialExpired,
    trialDaysLeft,
    paymentStatus: data.payment_status,
    trialEndsAt: data.trial_ends_at,
    loading,
    refetch,
  };
};
