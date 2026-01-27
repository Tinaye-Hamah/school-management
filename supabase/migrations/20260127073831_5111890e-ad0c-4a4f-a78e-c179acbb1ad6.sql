-- Add SMS quota and motto columns to schools table
ALTER TABLE public.schools 
ADD COLUMN IF NOT EXISTS sms_quota integer DEFAULT 100,
ADD COLUMN IF NOT EXISTS sms_used integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS motto text;

-- Create teacher_messages table for admin-to-teacher communication
CREATE TABLE public.teacher_messages (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    sender_id uuid NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    send_sms boolean DEFAULT false,
    sms_sent_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on teacher_messages
ALTER TABLE public.teacher_messages ENABLE ROW LEVEL SECURITY;

-- Admins can create and manage teacher messages
CREATE POLICY "School admins can manage teacher messages"
ON public.teacher_messages
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM user_roles
        WHERE user_roles.user_id = auth.uid()
        AND user_roles.school_id = teacher_messages.school_id
        AND user_roles.role = 'admin'
    )
);

-- Teachers can view messages for their school
CREATE POLICY "Teachers can view teacher messages"
ON public.teacher_messages
FOR SELECT
USING (belongs_to_school(auth.uid(), school_id));

-- Superusers can manage all teacher messages
CREATE POLICY "Superusers can manage all teacher messages"
ON public.teacher_messages
FOR ALL
USING (is_superuser(auth.uid()));

-- Add trigger for updated_at
CREATE TRIGGER update_teacher_messages_updated_at
BEFORE UPDATE ON public.teacher_messages
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();