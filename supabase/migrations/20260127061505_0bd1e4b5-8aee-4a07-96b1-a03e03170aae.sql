-- 1. Create class_teachers junction table for multiple teachers per class
CREATE TABLE public.class_teachers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
    is_primary boolean NOT NULL DEFAULT false,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    UNIQUE(class_id, teacher_id)
);

-- Enable RLS
ALTER TABLE public.class_teachers ENABLE ROW LEVEL SECURITY;

-- RLS Policies for class_teachers
CREATE POLICY "School admins can manage class teachers"
ON public.class_teachers FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.classes c
        JOIN public.user_roles ur ON ur.school_id = c.school_id
        WHERE c.id = class_teachers.class_id
        AND ur.user_id = auth.uid()
        AND ur.role = 'admin'::app_role
    )
);

CREATE POLICY "School members can view class teachers"
ON public.class_teachers FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.classes c
        WHERE c.id = class_teachers.class_id
        AND belongs_to_school(auth.uid(), c.school_id)
    )
);

CREATE POLICY "Superusers can manage all class teachers"
ON public.class_teachers FOR ALL
USING (is_superuser(auth.uid()));

-- 2. Create teacher_subjects junction table
CREATE TABLE public.teacher_subjects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
    subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    UNIQUE(teacher_id, subject_id)
);

-- Enable RLS
ALTER TABLE public.teacher_subjects ENABLE ROW LEVEL SECURITY;

-- RLS Policies for teacher_subjects
CREATE POLICY "School admins can manage teacher subjects"
ON public.teacher_subjects FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.teachers t
        JOIN public.user_roles ur ON ur.school_id = t.school_id
        WHERE t.id = teacher_subjects.teacher_id
        AND ur.user_id = auth.uid()
        AND ur.role = 'admin'::app_role
    )
);

CREATE POLICY "School members can view teacher subjects"
ON public.teacher_subjects FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.teachers t
        WHERE t.id = teacher_subjects.teacher_id
        AND belongs_to_school(auth.uid(), t.school_id)
    )
);

CREATE POLICY "Teachers can view their own subjects"
ON public.teacher_subjects FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.teachers t
        WHERE t.id = teacher_subjects.teacher_id
        AND t.user_id = auth.uid()
    )
);

CREATE POLICY "Superusers can manage all teacher subjects"
ON public.teacher_subjects FOR ALL
USING (is_superuser(auth.uid()));

-- 3. Create function to auto-generate subject code
CREATE OR REPLACE FUNCTION public.generate_subject_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    prefix TEXT;
    seq_num INTEGER;
    new_code TEXT;
BEGIN
    -- Generate prefix from first 3-4 letters of subject name (uppercase)
    prefix := UPPER(LEFT(REGEXP_REPLACE(NEW.name, '[^a-zA-Z]', '', 'g'), 4));
    
    -- If prefix is too short, pad it
    IF LENGTH(prefix) < 3 THEN
        prefix := RPAD(prefix, 3, 'X');
    END IF;
    
    -- Get sequence number for this prefix in the school
    SELECT COUNT(*) + 1 INTO seq_num 
    FROM public.subjects 
    WHERE school_id = NEW.school_id 
    AND code LIKE prefix || '%';
    
    -- Generate code: PREFIX + sequence number (if needed)
    IF seq_num = 1 THEN
        new_code := prefix;
    ELSE
        new_code := prefix || seq_num::TEXT;
    END IF;
    
    NEW.code := new_code;
    RETURN NEW;
END;
$$;

-- 4. Create trigger to auto-generate subject code on insert
CREATE TRIGGER generate_subject_code_trigger
BEFORE INSERT ON public.subjects
FOR EACH ROW
WHEN (NEW.code IS NULL OR NEW.code = '')
EXECUTE FUNCTION public.generate_subject_code();

-- 5. Migrate existing classes with teacher_id to class_teachers table
INSERT INTO public.class_teachers (class_id, teacher_id, is_primary)
SELECT c.id, t.id, true
FROM public.classes c
JOIN public.teachers t ON t.user_id = c.teacher_id
WHERE c.teacher_id IS NOT NULL
ON CONFLICT (class_id, teacher_id) DO NOTHING;