-- Add RLS policy for teachers to manage their own timetable entries
CREATE POLICY "Teachers can manage their own timetable entries"
ON public.timetable
FOR ALL
USING (auth.uid() = teacher_id)
WITH CHECK (auth.uid() = teacher_id);