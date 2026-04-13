-- Drop old SELECT policy for collaborators
DROP POLICY IF EXISTS "Collaborators can view their received collaborations" ON public.collaborations;

-- New SELECT policy: match by collaborator_id OR collaborator_email
CREATE POLICY "Collaborators can view their received collaborations"
ON public.collaborations
FOR SELECT
TO public
USING (
  auth.uid() = collaborator_id 
  OR collaborator_email = auth.email()
);

-- Drop old UPDATE policy for collaborators  
DROP POLICY IF EXISTS "Collaborators can update collaboration status" ON public.collaborations;

-- New UPDATE policy: match by collaborator_id OR collaborator_email
CREATE POLICY "Collaborators can update collaboration status"
ON public.collaborations
FOR UPDATE
TO public
USING (
  auth.uid() = collaborator_id 
  OR collaborator_email = auth.email()
);

-- Create a trigger to auto-set collaborator_id when email matches a known user
CREATE OR REPLACE FUNCTION public.resolve_collaborator_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  SELECT id INTO NEW.collaborator_id
  FROM auth.users
  WHERE email = NEW.collaborator_email
  LIMIT 1;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_collaborator_id ON public.collaborations;
CREATE TRIGGER set_collaborator_id
BEFORE INSERT ON public.collaborations
FOR EACH ROW
EXECUTE FUNCTION public.resolve_collaborator_id();