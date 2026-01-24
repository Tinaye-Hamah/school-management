-- Create app role enum for user roles
CREATE TYPE public.app_role AS ENUM ('superuser', 'admin', 'teacher');

-- Create school level enum
CREATE TYPE public.school_level AS ENUM ('primary', 'secondary', 'combined');

-- Create subscription status enum
CREATE TYPE public.subscription_status AS ENUM ('active', 'expired', 'suspended', 'trial');

-- Create payment status enum
CREATE TYPE public.payment_status AS ENUM ('pending', 'paid', 'overdue', 'cancelled');

-- Create attendance status enum
CREATE TYPE public.attendance_status AS ENUM ('present', 'absent', 'late', 'excused');

-- ============================================
-- PROFILES TABLE (for user information)
-- ============================================
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE,
    email TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view their own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================
-- USER ROLES TABLE (for role-based access)
-- ============================================
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    role app_role NOT NULL,
    school_id UUID, -- NULL for superusers
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, role, school_id)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id AND role = _role
    )
$$;

-- Function to check if user is superuser
CREATE OR REPLACE FUNCTION public.is_superuser(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id AND role = 'superuser'
    )
$$;

-- Function to check if user belongs to school
CREATE OR REPLACE FUNCTION public.belongs_to_school(_user_id UUID, _school_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id AND school_id = _school_id
    )
$$;

-- User roles policies
CREATE POLICY "Superusers can manage all roles" ON public.user_roles
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "Users can view their own roles" ON public.user_roles
    FOR SELECT USING (auth.uid() = user_id);

-- ============================================
-- SCHOOLS TABLE
-- ============================================
CREATE TABLE public.schools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    level school_level NOT NULL DEFAULT 'combined',
    address TEXT,
    phone TEXT,
    email TEXT,
    logo_url TEXT,
    principal_name TEXT,
    subscription_status subscription_status NOT NULL DEFAULT 'trial',
    subscription_expires_at TIMESTAMPTZ,
    max_students INTEGER DEFAULT 500,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

-- Schools policies
CREATE POLICY "Superusers can manage all schools" ON public.schools
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view their school" ON public.schools
    FOR SELECT USING (public.belongs_to_school(auth.uid(), id));

CREATE POLICY "School admins can update their school" ON public.schools
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = schools.id 
            AND role = 'admin'
        )
    );

-- ============================================
-- CLASSES TABLE
-- ============================================
CREATE TABLE public.classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    grade_level TEXT NOT NULL,
    section TEXT,
    academic_year TEXT NOT NULL DEFAULT '2024',
    teacher_id UUID, -- References user_id, will be linked to teachers
    capacity INTEGER DEFAULT 40,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;

-- Classes policies
CREATE POLICY "Superusers can manage all classes" ON public.classes
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view classes" ON public.classes
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage classes" ON public.classes
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = classes.school_id 
            AND role = 'admin'
        )
    );

CREATE POLICY "Teachers can update their classes" ON public.classes
    FOR UPDATE USING (auth.uid() = teacher_id);

-- ============================================
-- STUDENTS TABLE
-- ============================================
CREATE TABLE public.students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
    student_number TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    date_of_birth DATE,
    gender TEXT,
    address TEXT,
    parent_name TEXT,
    parent_phone TEXT,
    parent_email TEXT,
    admission_date DATE DEFAULT CURRENT_DATE,
    status TEXT DEFAULT 'active',
    photo_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(school_id, student_number)
);

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Students policies
CREATE POLICY "Superusers can manage all students" ON public.students
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view students" ON public.students
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage students" ON public.students
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = students.school_id 
            AND role = 'admin'
        )
    );

CREATE POLICY "Teachers can view students in their classes" ON public.students
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.classes
            WHERE classes.id = students.class_id
            AND classes.teacher_id = auth.uid()
        )
    );

-- ============================================
-- TEACHERS TABLE (extended profile for teachers)
-- ============================================
CREATE TABLE public.teachers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    employee_number TEXT,
    subject_specialization TEXT,
    qualification TEXT,
    join_date DATE DEFAULT CURRENT_DATE,
    status TEXT DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(school_id, user_id)
);

ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;

-- Teachers policies
CREATE POLICY "Superusers can manage all teachers" ON public.teachers
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view teachers" ON public.teachers
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage teachers" ON public.teachers
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = teachers.school_id 
            AND role = 'admin'
        )
    );

CREATE POLICY "Teachers can view and update their own record" ON public.teachers
    FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- ATTENDANCE TABLE
-- ============================================
CREATE TABLE public.attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    status attendance_status NOT NULL DEFAULT 'present',
    marked_by UUID NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(student_id, date)
);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- Attendance policies
CREATE POLICY "Superusers can manage all attendance" ON public.attendance
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view attendance" ON public.attendance
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage attendance" ON public.attendance
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = attendance.school_id 
            AND role = 'admin'
        )
    );

CREATE POLICY "Teachers can manage attendance for their classes" ON public.attendance
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.classes
            WHERE classes.id = attendance.class_id
            AND classes.teacher_id = auth.uid()
        )
    );

-- ============================================
-- FEE STRUCTURE TABLE
-- ============================================
CREATE TABLE public.fee_structures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    amount DECIMAL(10,2) NOT NULL,
    frequency TEXT DEFAULT 'term', -- term, monthly, yearly, once
    applicable_to TEXT DEFAULT 'all', -- all, primary, secondary, specific_class
    academic_year TEXT NOT NULL DEFAULT '2024',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;

-- Fee structure policies
CREATE POLICY "Superusers can manage all fee structures" ON public.fee_structures
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view fee structures" ON public.fee_structures
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage fee structures" ON public.fee_structures
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = fee_structures.school_id 
            AND role = 'admin'
        )
    );

-- ============================================
-- PAYMENTS TABLE
-- ============================================
CREATE TABLE public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    fee_structure_id UUID REFERENCES public.fee_structures(id) ON DELETE SET NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_method TEXT DEFAULT 'cash',
    receipt_number TEXT,
    status payment_status NOT NULL DEFAULT 'paid',
    notes TEXT,
    recorded_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Payments policies
CREATE POLICY "Superusers can manage all payments" ON public.payments
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view payments" ON public.payments
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage payments" ON public.payments
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = payments.school_id 
            AND role = 'admin'
        )
    );

-- ============================================
-- SCHEME BOOKS TABLE (for teachers)
-- ============================================
CREATE TABLE public.scheme_books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL,
    subject TEXT NOT NULL,
    week_number INTEGER NOT NULL,
    topic TEXT NOT NULL,
    objectives TEXT,
    activities TEXT,
    resources TEXT,
    assessment TEXT,
    notes TEXT,
    academic_year TEXT NOT NULL DEFAULT '2024',
    term TEXT NOT NULL DEFAULT 'Term 1',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.scheme_books ENABLE ROW LEVEL SECURITY;

-- Scheme books policies
CREATE POLICY "Superusers can manage all scheme books" ON public.scheme_books
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view scheme books" ON public.scheme_books
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage scheme books" ON public.scheme_books
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = scheme_books.school_id 
            AND role = 'admin'
        )
    );

CREATE POLICY "Teachers can manage their own scheme books" ON public.scheme_books
    FOR ALL USING (auth.uid() = teacher_id);

-- ============================================
-- ANNOUNCEMENTS TABLE
-- ============================================
CREATE TABLE public.announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    target_audience TEXT DEFAULT 'all', -- all, teachers, parents, specific_class
    target_class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
    send_sms BOOLEAN DEFAULT false,
    sms_sent_at TIMESTAMPTZ,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Announcements policies
CREATE POLICY "Superusers can manage all announcements" ON public.announcements
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view announcements" ON public.announcements
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage announcements" ON public.announcements
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = announcements.school_id 
            AND role = 'admin'
        )
    );

-- ============================================
-- SMS LOGS TABLE
-- ============================================
CREATE TABLE public.sms_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    announcement_id UUID REFERENCES public.announcements(id) ON DELETE SET NULL,
    recipient_phone TEXT NOT NULL,
    recipient_name TEXT,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'pending', -- pending, sent, failed
    sent_at TIMESTAMPTZ,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sms_logs ENABLE ROW LEVEL SECURITY;

-- SMS logs policies
CREATE POLICY "Superusers can manage all sms logs" ON public.sms_logs
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School admins can view sms logs" ON public.sms_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = sms_logs.school_id 
            AND role = 'admin'
        )
    );

-- ============================================
-- TIMETABLE TABLE
-- ============================================
CREATE TABLE public.timetable (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    teacher_id UUID,
    subject TEXT NOT NULL,
    day_of_week INTEGER NOT NULL, -- 0 = Monday, 6 = Sunday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.timetable ENABLE ROW LEVEL SECURITY;

-- Timetable policies
CREATE POLICY "Superusers can manage all timetables" ON public.timetable
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School members can view timetables" ON public.timetable
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

CREATE POLICY "School admins can manage timetables" ON public.timetable
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid() 
            AND school_id = timetable.school_id 
            AND role = 'admin'
        )
    );

-- ============================================
-- SUBSCRIPTIONS TABLE (for superuser to track payments)
-- ============================================
CREATE TABLE public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    plan_name TEXT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE NOT NULL,
    status subscription_status NOT NULL DEFAULT 'active',
    payment_reference TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- Subscriptions policies (only superusers)
CREATE POLICY "Superusers can manage all subscriptions" ON public.subscriptions
    FOR ALL USING (public.is_superuser(auth.uid()));

CREATE POLICY "School admins can view their subscriptions" ON public.subscriptions
    FOR SELECT USING (public.belongs_to_school(auth.uid(), school_id));

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Apply triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_schools_updated_at BEFORE UPDATE ON public.schools
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_classes_updated_at BEFORE UPDATE ON public.classes
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_students_updated_at BEFORE UPDATE ON public.students
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_teachers_updated_at BEFORE UPDATE ON public.teachers
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_fee_structures_updated_at BEFORE UPDATE ON public.fee_structures
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_scheme_books_updated_at BEFORE UPDATE ON public.scheme_books
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_announcements_updated_at BEFORE UPDATE ON public.announcements
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_timetable_updated_at BEFORE UPDATE ON public.timetable
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to get user's school ID
CREATE OR REPLACE FUNCTION public.get_user_school_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT school_id FROM public.user_roles
    WHERE user_id = _user_id AND school_id IS NOT NULL
    LIMIT 1
$$;

-- Function to generate receipt number
CREATE OR REPLACE FUNCTION public.generate_receipt_number()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    receipt_num TEXT;
BEGIN
    receipt_num := 'RCP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
    RETURN receipt_num;
END;
$$;

-- Function to generate student number
CREATE OR REPLACE FUNCTION public.generate_student_number(_school_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    student_num TEXT;
    year_suffix TEXT;
    seq_num INTEGER;
BEGIN
    year_suffix := TO_CHAR(NOW(), 'YY');
    SELECT COUNT(*) + 1 INTO seq_num FROM public.students WHERE school_id = _school_id;
    student_num := 'STU-' || year_suffix || '-' || LPAD(seq_num::TEXT, 4, '0');
    RETURN student_num;
END;
$$;