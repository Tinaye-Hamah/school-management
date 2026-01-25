-- Create pending_users table for admin approval workflow
CREATE TABLE public.pending_users (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE,
    email TEXT NOT NULL,
    full_name TEXT NOT NULL,
    requested_role app_role NOT NULL,
    school_id UUID REFERENCES public.schools(id),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    rejection_reason TEXT,
    reviewed_by UUID,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.pending_users ENABLE ROW LEVEL SECURITY;

-- Superusers can manage all pending users
CREATE POLICY "Superusers can manage all pending users" 
ON public.pending_users 
FOR ALL 
USING (is_superuser(auth.uid()));

-- School admins can view and manage pending users for their school
CREATE POLICY "School admins can manage pending users for their school" 
ON public.pending_users 
FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM user_roles
        WHERE user_roles.user_id = auth.uid() 
        AND user_roles.school_id = pending_users.school_id 
        AND user_roles.role = 'admin'
    )
);

-- Users can view their own pending registration
CREATE POLICY "Users can view their own pending registration" 
ON public.pending_users 
FOR SELECT 
USING (auth.uid() = user_id);

-- Users can insert their own pending registration
CREATE POLICY "Users can insert their own pending registration" 
ON public.pending_users 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Create trigger for updated_at
CREATE TRIGGER update_pending_users_updated_at
BEFORE UPDATE ON public.pending_users
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add school_invite_code column to schools table for invite-only flow
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS invite_code TEXT UNIQUE;

-- Generate invite codes for existing schools
UPDATE public.schools 
SET invite_code = UPPER(SUBSTRING(md5(random()::text) FROM 1 FOR 8))
WHERE invite_code IS NULL;

-- Make invite_code NOT NULL with a default generator for new schools
ALTER TABLE public.schools ALTER COLUMN invite_code SET DEFAULT UPPER(SUBSTRING(md5(random()::text) FROM 1 FOR 8));