-- Add subjects table
CREATE TABLE public.subjects (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT,
    description TEXT,
    grade_levels TEXT[], -- Which grade levels this subject applies to
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(school_id, name)
);

-- Enable RLS on subjects
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

-- Subjects policies
CREATE POLICY "School admins can manage subjects"
    ON public.subjects FOR ALL
    USING (EXISTS (
        SELECT 1 FROM user_roles
        WHERE user_roles.user_id = auth.uid()
        AND user_roles.school_id = subjects.school_id
        AND user_roles.role = 'admin'::app_role
    ));

CREATE POLICY "School members can view subjects"
    ON public.subjects FOR SELECT
    USING (belongs_to_school(auth.uid(), school_id));

CREATE POLICY "Superusers can manage all subjects"
    ON public.subjects FOR ALL
    USING (is_superuser(auth.uid()));

-- Add academic_terms table for term management
CREATE TABLE public.academic_terms (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL, -- e.g., "Term 1", "Term 2", "Term 3"
    academic_year TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT false,
    billing_generated BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on academic_terms
ALTER TABLE public.academic_terms ENABLE ROW LEVEL SECURITY;

-- Academic terms policies
CREATE POLICY "School admins can manage academic terms"
    ON public.academic_terms FOR ALL
    USING (EXISTS (
        SELECT 1 FROM user_roles
        WHERE user_roles.user_id = auth.uid()
        AND user_roles.school_id = academic_terms.school_id
        AND user_roles.role = 'admin'::app_role
    ));

CREATE POLICY "School members can view academic terms"
    ON public.academic_terms FOR SELECT
    USING (belongs_to_school(auth.uid(), school_id));

CREATE POLICY "Superusers can manage all academic terms"
    ON public.academic_terms FOR ALL
    USING (is_superuser(auth.uid()));

-- Add student billing columns to students table
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS is_beam BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS is_scholarship BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS scholarship_percentage NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS previous_class_id UUID REFERENCES public.classes(id),
ADD COLUMN IF NOT EXISTS balance NUMERIC DEFAULT 0;

-- Add term_id to fee_structures for term-specific fees
ALTER TABLE public.fee_structures
ADD COLUMN IF NOT EXISTS term_id UUID REFERENCES public.academic_terms(id);

-- Add term_id to payments for term-specific payments
ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS term_id UUID REFERENCES public.academic_terms(id);

-- Create student_bills table for auto-generated term bills
CREATE TABLE public.student_bills (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE CASCADE,
    fee_structure_id UUID REFERENCES public.fee_structures(id),
    original_amount NUMERIC NOT NULL,
    discount_amount NUMERIC DEFAULT 0,
    final_amount NUMERIC NOT NULL,
    paid_amount NUMERIC DEFAULT 0,
    balance NUMERIC GENERATED ALWAYS AS (final_amount - paid_amount) STORED,
    status TEXT DEFAULT 'pending', -- pending, partial, paid
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(student_id, term_id, fee_structure_id)
);

-- Enable RLS on student_bills
ALTER TABLE public.student_bills ENABLE ROW LEVEL SECURITY;

-- Student bills policies
CREATE POLICY "School admins can manage student bills"
    ON public.student_bills FOR ALL
    USING (EXISTS (
        SELECT 1 FROM user_roles
        WHERE user_roles.user_id = auth.uid()
        AND user_roles.school_id = student_bills.school_id
        AND user_roles.role = 'admin'::app_role
    ));

CREATE POLICY "School members can view student bills"
    ON public.student_bills FOR SELECT
    USING (belongs_to_school(auth.uid(), school_id));

CREATE POLICY "Superusers can manage all student bills"
    ON public.student_bills FOR ALL
    USING (is_superuser(auth.uid()));

-- Add school stamp_url column
ALTER TABLE public.schools
ADD COLUMN IF NOT EXISTS stamp_url TEXT;

-- Create storage bucket for school assets
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-assets', 'school-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for school assets
CREATE POLICY "School admins can upload assets"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'school-assets' 
        AND EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_roles.user_id = auth.uid()
            AND user_roles.role = 'admin'::app_role
        )
    );

CREATE POLICY "School assets are publicly accessible"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'school-assets');

CREATE POLICY "School admins can update their assets"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'school-assets')
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_roles.user_id = auth.uid()
            AND user_roles.role = 'admin'::app_role
        )
    );

CREATE POLICY "School admins can delete their assets"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'school-assets' 
        AND EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_roles.user_id = auth.uid()
            AND user_roles.role = 'admin'::app_role
        )
    );

-- Create triggers for updated_at
CREATE TRIGGER update_subjects_updated_at
    BEFORE UPDATE ON public.subjects
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_academic_terms_updated_at
    BEFORE UPDATE ON public.academic_terms
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_bills_updated_at
    BEFORE UPDATE ON public.student_bills
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();