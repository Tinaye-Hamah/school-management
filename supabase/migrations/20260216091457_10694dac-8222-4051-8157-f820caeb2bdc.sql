
-- Drop conflicting policy and recreate
DROP POLICY IF EXISTS "Students can view published resources" ON public.library_resources;
DROP POLICY IF EXISTS "Teachers can upload resources" ON public.library_resources;

-- Allow teachers to insert resources for their school
CREATE POLICY "Teachers can upload resources"
  ON public.library_resources FOR INSERT
  WITH CHECK (belongs_to_school(auth.uid(), school_id));

-- Allow students to view published resources from their school  
CREATE POLICY "Students can view published library resources"
  ON public.library_resources FOR SELECT
  USING (
    is_published = true AND
    EXISTS (
      SELECT 1 FROM student_access sa
      WHERE sa.user_id = auth.uid() AND sa.school_id = library_resources.school_id
    )
  );
