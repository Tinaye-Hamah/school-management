-- Create a helper function to check if the current user is the teacher
-- This properly maps auth.uid() to teachers.user_id to get teachers.id
CREATE OR REPLACE FUNCTION public.is_teacher_owner(_teacher_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teachers
    WHERE id = _teacher_id
    AND user_id = auth.uid()
  )
$$;

-- Drop old timetable policy that was incorrectly checking auth.uid() = teacher_id
DROP POLICY IF EXISTS "Teachers can manage their own timetable entries" ON public.timetable;

-- Create new policy using the helper function
CREATE POLICY "Teachers can manage their own timetable entries"
ON public.timetable
FOR ALL
USING (public.is_teacher_owner(teacher_id))
WITH CHECK (public.is_teacher_owner(teacher_id));

-- Drop old scheme_books policy
DROP POLICY IF EXISTS "Teachers can manage their own scheme books" ON public.scheme_books;

-- Create new policy using the helper function
CREATE POLICY "Teachers can manage their own scheme books"
ON public.scheme_books
FOR ALL
USING (public.is_teacher_owner(teacher_id))
WITH CHECK (public.is_teacher_owner(teacher_id));

-- Fix attendance policy - teachers should be able to manage attendance for classes they're assigned to
DROP POLICY IF EXISTS "Teachers can manage attendance for their classes" ON public.attendance;

CREATE POLICY "Teachers can manage attendance for their classes"
ON public.attendance
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.class_teachers ct
    JOIN public.teachers t ON t.id = ct.teacher_id
    WHERE ct.class_id = attendance.class_id
    AND t.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.class_teachers ct
    JOIN public.teachers t ON t.id = ct.teacher_id
    WHERE ct.class_id = attendance.class_id
    AND t.user_id = auth.uid()
  )
);