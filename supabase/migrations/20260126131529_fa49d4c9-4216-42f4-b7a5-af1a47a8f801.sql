-- Drop the problematic policies that cause infinite recursion
DROP POLICY IF EXISTS "School admins can insert user roles for their school" ON public.user_roles;
DROP POLICY IF EXISTS "School admins can manage user roles for their school" ON public.user_roles;

-- Create a security definer function to check if user is admin of a school
CREATE OR REPLACE FUNCTION public.is_school_admin(_user_id uuid, _school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id 
    AND school_id = _school_id 
    AND role = 'admin'::app_role
  )
$$;

-- Now create policies using the security definer function
CREATE POLICY "School admins can insert user roles for their school"
ON public.user_roles
FOR INSERT
WITH CHECK (
  public.is_school_admin(auth.uid(), school_id)
);

CREATE POLICY "School admins can manage user roles for their school"
ON public.user_roles
FOR ALL
USING (
  public.is_school_admin(auth.uid(), school_id)
);