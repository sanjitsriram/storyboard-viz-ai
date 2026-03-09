
-- Add trial_ends_at and payment_status to subscriptions
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'none';

-- Payments table to track PayU transactions
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'pending',
  payu_txn_id TEXT,
  payu_mihpayid TEXT,
  plan TEXT NOT NULL DEFAULT 'premium',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own payments"
  ON public.payments FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own payments"
  ON public.payments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to start 7-day trial
CREATE OR REPLACE FUNCTION public.start_trial()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM subscriptions WHERE user_id = auth.uid()) THEN
    UPDATE subscriptions
    SET tier = 'premium',
        trial_ends_at = now() + INTERVAL '7 days',
        payment_status = 'trial',
        updated_at = now()
    WHERE user_id = auth.uid() AND tier = 'free';
  ELSE
    INSERT INTO subscriptions (user_id, tier, trial_ends_at, payment_status)
    VALUES (auth.uid(), 'premium', now() + INTERVAL '7 days', 'trial');
  END IF;
END;
$$;

-- Function to activate premium after payment
CREATE OR REPLACE FUNCTION public.activate_premium_payment(p_payment_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE subscriptions
  SET tier = 'premium',
      trial_ends_at = NULL,
      payment_status = 'paid',
      updated_at = now()
  WHERE user_id = auth.uid();
END;
$$;
