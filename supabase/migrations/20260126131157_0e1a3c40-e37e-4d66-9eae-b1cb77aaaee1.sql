-- Allow school admins to insert user roles for their school
CREATE POLICY "School admins can insert user roles for their school"
ON public.user_roles
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.school_id = user_roles.school_id 
    AND ur.role = 'admin'::app_role
  )
);

-- Allow school admins to manage user roles for their school (update/delete)
CREATE POLICY "School admins can manage user roles for their school"
ON public.user_roles
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.school_id = user_roles.school_id 
    AND ur.role = 'admin'::app_role
  )
);