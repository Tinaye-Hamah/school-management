import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Teacher {
  id: string;
  user_id: string;
  school_id: string;
  employee_number: string | null;
  qualification: string | null;
  subject_specialization: string | null;
  status: string | null;
}

interface Class {
  id: string;
  name: string;
  grade_level: string;
}

export function useTeacher() {
  const { user, schoolId } = useAuth();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTeacherData = async () => {
      if (!user || !schoolId) {
        setLoading(false);
        return;
      }

      setLoading(true);

      // First, get the teacher record for this user
      const { data: teacherData, error: teacherError } = await supabase
        .from("teachers")
        .select("*")
        .eq("user_id", user.id)
        .eq("school_id", schoolId)
        .maybeSingle();

      if (teacherError) {
        console.error("Error fetching teacher:", teacherError);
        setLoading(false);
        return;
      }

      setTeacher(teacherData);

      if (!teacherData) {
        setLoading(false);
        return;
      }

      // Fetch classes assigned via class_teachers table
      const { data: classTeacherData } = await supabase
        .from("class_teachers")
        .select("class_id")
        .eq("teacher_id", teacherData.id);

      const classIds = classTeacherData?.map(ct => ct.class_id) || [];

      // Also fetch classes with direct teacher_id assignment (legacy)
      const { data: directClasses } = await supabase
        .from("classes")
        .select("id, name, grade_level")
        .eq("school_id", schoolId)
        .eq("teacher_id", teacherData.id);

      // Fetch classes from class_teachers
      let assignedClasses: Class[] = [];
      if (classIds.length > 0) {
        const { data } = await supabase
          .from("classes")
          .select("id, name, grade_level")
          .in("id", classIds);
        assignedClasses = data || [];
      }

      // Merge and deduplicate
      const allClasses = [...(directClasses || []), ...assignedClasses];
      const uniqueClasses = allClasses.filter((cls, index, self) =>
        index === self.findIndex(c => c.id === cls.id)
      );

      setClasses(uniqueClasses);
      setLoading(false);
    };

    fetchTeacherData();
  }, [user, schoolId]);

  return { teacher, classes, loading };
}
