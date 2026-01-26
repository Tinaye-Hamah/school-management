-- Allow anyone to look up schools by invite code (needed for registration)
CREATE POLICY "Anyone can lookup schools by invite code"
ON public.schools
FOR SELECT
USING (invite_code IS NOT NULL);