-- Update existing teachers without employee numbers using a subquery approach
UPDATE public.teachers t
SET employee_number = 'EMP-' || TO_CHAR(t.created_at, 'YY') || '-' || LPAD(
    (SELECT COUNT(*) FROM public.teachers t2 
     WHERE t2.school_id = t.school_id 
     AND t2.created_at <= t.created_at)::TEXT, 4, '0'
)
WHERE t.employee_number IS NULL;