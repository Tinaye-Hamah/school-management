
-- Add curriculum support to schools
ALTER TABLE public.schools ADD COLUMN curricula text[] DEFAULT ARRAY['ZIMSEC'];
ALTER TABLE public.schools ADD COLUMN student_portal_enabled boolean DEFAULT false;

-- Add curriculum to subjects
ALTER TABLE public.subjects ADD COLUMN curriculum text DEFAULT 'ZIMSEC';

-- Add 'student' to the app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'student';

-- Grading scales per curriculum
CREATE TABLE public.grading_scales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  curriculum text NOT NULL DEFAULT 'ZIMSEC',
  grade_label text NOT NULL,
  min_score numeric NOT NULL,
  max_score numeric NOT NULL,
  grade_point numeric,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.grading_scales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "School admins can manage grading scales" ON public.grading_scales FOR ALL
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND school_id = grading_scales.school_id AND role = 'admin'));
CREATE POLICY "School members can view grading scales" ON public.grading_scales FOR SELECT
  USING (belongs_to_school(auth.uid(), school_id));
CREATE POLICY "Superusers can manage all grading scales" ON public.grading_scales FOR ALL
  USING (is_superuser(auth.uid()));

-- Exams
CREATE TABLE public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  term_id uuid REFERENCES public.academic_terms(id),
  name text NOT NULL,
  exam_type text NOT NULL DEFAULT 'end_of_term',
  curriculum text NOT NULL DEFAULT 'ZIMSEC',
  start_date date,
  end_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "School admins can manage exams" ON public.exams FOR ALL
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND school_id = exams.school_id AND role = 'admin'));
CREATE POLICY "School members can view exams" ON public.exams FOR SELECT
  USING (belongs_to_school(auth.uid(), school_id));
CREATE POLICY "Superusers can manage all exams" ON public.exams FOR ALL
  USING (is_superuser(auth.uid()));

-- Student access (before student_results so RLS can reference it)
CREATE TABLE public.student_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid,
  access_code text NOT NULL UNIQUE,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(student_id)
);
ALTER TABLE public.student_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "School admins can manage student access" ON public.student_access FOR ALL
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND school_id = student_access.school_id AND role = 'admin'));
CREATE POLICY "Students can view their own access" ON public.student_access FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "Superusers can manage all student access" ON public.student_access FOR ALL
  USING (is_superuser(auth.uid()));

-- Student results
CREATE TABLE public.student_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  score numeric,
  grade text,
  teacher_comment text,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.student_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "School admins can manage results" ON public.student_results FOR ALL
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND school_id = student_results.school_id AND role = 'admin'));
CREATE POLICY "Teachers can manage results for their classes" ON public.student_results FOR ALL
  USING (EXISTS (
    SELECT 1 FROM students s JOIN class_teachers ct ON ct.class_id = s.class_id JOIN teachers t ON t.id = ct.teacher_id
    WHERE s.id = student_results.student_id AND t.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM students s JOIN class_teachers ct ON ct.class_id = s.class_id JOIN teachers t ON t.id = ct.teacher_id
    WHERE s.id = student_results.student_id AND t.user_id = auth.uid()
  ));
CREATE POLICY "Students can view their own results" ON public.student_results FOR SELECT
  USING (EXISTS (SELECT 1 FROM student_access sa WHERE sa.student_id = student_results.student_id AND sa.user_id = auth.uid()));
CREATE POLICY "Superusers can manage all results" ON public.student_results FOR ALL
  USING (is_superuser(auth.uid()));

-- Additional student RLS policies on existing tables
CREATE POLICY "Students can view their own record" ON public.students FOR SELECT
  USING (EXISTS (SELECT 1 FROM student_access sa WHERE sa.student_id = students.id AND sa.user_id = auth.uid()));
CREATE POLICY "Students can view their own bills" ON public.student_bills FOR SELECT
  USING (EXISTS (SELECT 1 FROM student_access sa WHERE sa.student_id = student_bills.student_id AND sa.user_id = auth.uid()));
CREATE POLICY "Students can view their own attendance" ON public.attendance FOR SELECT
  USING (EXISTS (SELECT 1 FROM student_access sa WHERE sa.student_id = attendance.student_id AND sa.user_id = auth.uid()));
CREATE POLICY "Students can view their class timetable" ON public.timetable FOR SELECT
  USING (EXISTS (SELECT 1 FROM student_access sa JOIN students s ON s.id = sa.student_id WHERE sa.user_id = auth.uid() AND s.class_id = timetable.class_id));
CREATE POLICY "Students can view announcements" ON public.announcements FOR SELECT
  USING (EXISTS (SELECT 1 FROM student_access sa JOIN students s ON s.id = sa.student_id WHERE sa.user_id = auth.uid() AND s.school_id = announcements.school_id));

-- Triggers
CREATE TRIGGER update_grading_scales_updated_at BEFORE UPDATE ON public.grading_scales FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_exams_updated_at BEFORE UPDATE ON public.exams FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_results_updated_at BEFORE UPDATE ON public.student_results FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_access_updated_at BEFORE UPDATE ON public.student_access FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
