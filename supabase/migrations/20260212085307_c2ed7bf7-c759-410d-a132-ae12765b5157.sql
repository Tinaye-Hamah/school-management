
-- Allow authenticated users to insert their own role (for student self-registration via access code)
CREATE POLICY "Users can insert their own student role"
ON public.user_roles
FOR INSERT
WITH CHECK (auth.uid() = user_id AND role = 'student');

-- Allow the student_access row to be updated to link user_id when it's currently null
CREATE POLICY "Allow linking user to student access"
ON public.student_access
FOR UPDATE
USING (user_id IS NULL OR user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Allow anyone authenticated to read student_access by access_code (for login lookup)
CREATE POLICY "Allow access code lookup"
ON public.student_access
FOR SELECT
USING (true);
