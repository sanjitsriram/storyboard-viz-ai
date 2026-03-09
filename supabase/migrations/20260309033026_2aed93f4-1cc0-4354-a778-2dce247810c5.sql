
-- Allow users to insert their own subscription
CREATE POLICY "Users can insert their own subscription"
ON public.subscriptions
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Allow users to update their own subscription
CREATE POLICY "Users can update their own subscription"
ON public.subscriptions
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Function to toggle premium for testing
CREATE OR REPLACE FUNCTION public.toggle_premium()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM subscriptions WHERE user_id = auth.uid()) THEN
    UPDATE subscriptions 
    SET tier = CASE WHEN tier = 'free' THEN 'premium'::subscription_tier ELSE 'free'::subscription_tier END,
        updated_at = now()
    WHERE user_id = auth.uid();
  ELSE
    INSERT INTO subscriptions (user_id, tier) VALUES (auth.uid(), 'premium');
  END IF;
END;
$$;
