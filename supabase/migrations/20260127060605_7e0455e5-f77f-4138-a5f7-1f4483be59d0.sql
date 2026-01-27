-- Allow school admins and teachers in same school to view profiles of users in their school
CREATE POLICY "School members can view profiles of users in their school"
ON public.profiles
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur1
    WHERE ur1.user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur2
      WHERE ur2.user_id = profiles.user_id
      AND ur2.school_id = ur1.school_id
    )
  )
);