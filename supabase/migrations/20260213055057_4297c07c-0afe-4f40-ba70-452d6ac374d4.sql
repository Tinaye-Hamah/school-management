
-- Table to track report publishing status per class/exam
CREATE TABLE public.report_publishing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id),
  exam_id uuid NOT NULL REFERENCES public.exams(id),
  class_id uuid NOT NULL REFERENCES public.classes(id),
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamp with time zone,
  published_by uuid,
  total_students integer DEFAULT 0,
  students_with_marks integer DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(exam_id, class_id)
);

ALTER TABLE public.report_publishing ENABLE ROW LEVEL SECURITY;

CREATE POLICY "School admins can manage report publishing"
  ON public.report_publishing FOR ALL
  USING (EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.school_id = report_publishing.school_id
    AND user_roles.role = 'admin'::app_role
  ));

CREATE POLICY "School members can view report publishing"
  ON public.report_publishing FOR SELECT
  USING (belongs_to_school(auth.uid(), school_id));

CREATE POLICY "Superusers can manage all report publishing"
  ON public.report_publishing FOR ALL
  USING (is_superuser(auth.uid()));

-- E-Library resources table
CREATE TABLE public.library_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id),
  uploaded_by uuid NOT NULL,
  title text NOT NULL,
  description text,
  resource_type text NOT NULL DEFAULT 'document', -- document, video, audio, link
  file_url text,
  external_url text,
  subject text,
  grade_level text,
  category text,
  file_size bigint,
  mime_type text,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.library_resources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "School admins can manage library resources"
  ON public.library_resources FOR ALL
  USING (EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.school_id = library_resources.school_id
    AND user_roles.role = 'admin'::app_role
  ));

CREATE POLICY "Teachers can manage their own resources"
  ON public.library_resources FOR ALL
  USING (auth.uid() = uploaded_by)
  WITH CHECK (auth.uid() = uploaded_by);

CREATE POLICY "School members can view published resources"
  ON public.library_resources FOR SELECT
  USING (is_published = true AND belongs_to_school(auth.uid(), school_id));

CREATE POLICY "Students can view published resources"
  ON public.library_resources FOR SELECT
  USING (is_published = true AND EXISTS (
    SELECT 1 FROM student_access sa
    JOIN students s ON s.id = sa.student_id
    WHERE sa.user_id = auth.uid() AND s.school_id = library_resources.school_id
  ));

CREATE POLICY "Superusers can manage all library resources"
  ON public.library_resources FOR ALL
  USING (is_superuser(auth.uid()));

-- Storage bucket for library files
INSERT INTO storage.buckets (id, name, public) VALUES ('library', 'library', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "School members can upload library files"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'library' AND auth.role() = 'authenticated');

CREATE POLICY "Anyone can view library files"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'library');

CREATE POLICY "Owners can delete library files"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'library' AND auth.uid()::text = (storage.foldername(name))[1]);
