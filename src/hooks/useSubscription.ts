import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export const useSubscription = () => {
  const { user } = useAuth();
  const [tier, setTier] = useState<"free" | "premium">("free");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("tier")
        .eq("user_id", user.id)
        .single();
      if (data) setTier(data.tier);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const isPremium = tier === "premium";
  return { tier, isPremium, loading };
};
