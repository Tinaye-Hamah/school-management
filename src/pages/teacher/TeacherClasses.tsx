import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BookOpen, Users, Loader2, Eye, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";

interface Student {
  id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  gender: string | null;
  parent_name: string | null;
  parent_phone: string | null;
}

interface Class {
  id: string;
  name: string;
  grade_level: string;
  section: string | null;
  academic_year: string;
  is_primary: boolean;
  student_count?: number;
  students?: Student[];
}

interface TeacherSubject {
  id: string;
  name: string;
  code: string | null;
}

export default function TeacherClasses() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [subjects, setSubjects] = useState<TeacherSubject[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [showStudentsDialog, setShowStudentsDialog] = useState(false);
  const { user, schoolId } = useAuth();

  useEffect(() => {
    const fetchTeacherData = async () => {
      if (!user || !schoolId) return;
      
      setLoading(true);
      
      // First, get the teacher record for this user
      const { data: teacherData, error: teacherError } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .eq("school_id", schoolId)
        .maybeSingle();

      if (teacherError || !teacherData) {
        console.error("Error fetching teacher:", teacherError);
        setLoading(false);
        return;
      }

      const teacherId = teacherData.id;

      // Fetch classes assigned to this teacher via class_teachers junction
      const { data: classTeachersData, error: ctError } = await supabase
        .from("class_teachers")
        .select("class_id, is_primary")
        .eq("teacher_id", teacherId);

      if (ctError) {
        console.error("Error fetching class teachers:", ctError);
        setLoading(false);
        return;
      }

      if (!classTeachersData || classTeachersData.length === 0) {
        // Fall back to checking the legacy teacher_id field on classes
        const { data: legacyClasses, error: legacyError } = await supabase
          .from("classes")
          .select("*")
          .eq("school_id", schoolId)
          .eq("teacher_id", user.id);

        if (legacyError) {
          console.error("Error:", legacyError);
        } else if (legacyClasses && legacyClasses.length > 0) {
          // Get student counts for legacy classes
          const classesWithCounts = await Promise.all(
            legacyClasses.map(async (cls) => {
              const { count } = await supabase
                .from("students")
                .select("*", { count: "exact", head: true })
                .eq("class_id", cls.id);
              return { ...cls, student_count: count || 0, is_primary: true };
            })
          );
          setClasses(classesWithCounts);
        }
        setLoading(false);
        return;
      }

      // Fetch class details
      const classIds = classTeachersData.map(ct => ct.class_id);
      const { data: classesData, error: classesError } = await supabase
        .from("classes")
        .select("*")
        .in("id", classIds);

      if (classesError) {
        console.error("Error fetching classes:", classesError);
        setLoading(false);
        return;
      }

      // Get student counts and map is_primary
      const classesWithDetails = await Promise.all(
        (classesData || []).map(async (cls) => {
          const { count } = await supabase
            .from("students")
            .select("*", { count: "exact", head: true })
            .eq("class_id", cls.id);
          
          const classTeacher = classTeachersData.find(ct => ct.class_id === cls.id);
          
          return { 
            ...cls, 
            student_count: count || 0,
            is_primary: classTeacher?.is_primary || false 
          };
        })
      );
      setClasses(classesWithDetails);

      // Fetch assigned subjects
      const { data: teacherSubjectsData } = await supabase
        .from("teacher_subjects")
        .select("subject_id")
        .eq("teacher_id", teacherId);

      if (teacherSubjectsData && teacherSubjectsData.length > 0) {
        const subjectIds = teacherSubjectsData.map(ts => ts.subject_id);
        const { data: subjectsData } = await supabase
          .from("subjects")
          .select("id, name, code")
          .in("id", subjectIds);

        if (subjectsData) {
          setSubjects(subjectsData);
        }
      }
      
      setLoading(false);
    };

    fetchTeacherData();
  }, [user, schoolId]);

  const handleViewStudents = async (cls: Class) => {
    // Fetch students for this class
    const { data: studentsData, error } = await supabase
      .from("students")
      .select("id, student_number, first_name, last_name, gender, parent_name, parent_phone")
      .eq("class_id", cls.id)
      .eq("status", "active")
      .order("last_name");

    if (!error && studentsData) {
      setSelectedClass({ ...cls, students: studentsData });
      setShowStudentsDialog(true);
    }
  };

  return (
    <DashboardLayout role="teacher" userName="Teacher">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">My Classes</h1>
          <p className="text-muted-foreground mt-1">
            View your assigned classes and students.
          </p>
        </div>

        {/* Assigned Subjects */}
        {subjects.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">My Subjects</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {subjects.map((subject) => (
                  <Badge key={subject.id} variant="secondary">
                    {subject.name}
                    {subject.code && (
                      <span className="ml-1 font-mono text-xs opacity-70">
                        ({subject.code})
                      </span>
                    )}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : classes.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Classes Assigned</h3>
              <p className="text-muted-foreground">
                You haven't been assigned to any classes yet.
                Contact your school administrator.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {classes.map((cls) => (
              <Card key={cls.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>{cls.name}</span>
                    <div className="flex items-center gap-2">
                      {cls.is_primary && (
                        <Badge variant="default" className="text-xs">Primary</Badge>
                      )}
                      <BookOpen className="h-5 w-5 text-muted-foreground" />
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Grade: {cls.grade_level} {cls.section && `- ${cls.section}`}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Year: {cls.academic_year}
                    </p>
                    <div className="flex items-center gap-2 text-sm">
                      <Users className="h-4 w-4" />
                      <span>{cls.student_count} students</span>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => handleViewStudents(cls)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      Students
                    </Button>
                    <Button asChild size="sm" className="flex-1">
                      <Link to={`/teacher/register?class=${cls.id}`}>
                        <Calendar className="h-4 w-4 mr-1" />
                        Attendance
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Students Dialog */}
        <Dialog open={showStudentsDialog} onOpenChange={setShowStudentsDialog}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle>
                Students in {selectedClass?.name}
              </DialogTitle>
              <DialogDescription>
                {selectedClass?.grade_level} {selectedClass?.section && `- Section ${selectedClass.section}`}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto">
              {selectedClass?.students && selectedClass.students.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student #</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Gender</TableHead>
                      <TableHead>Parent/Guardian</TableHead>
                      <TableHead>Contact</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedClass.students.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell className="font-mono text-sm">
                          {student.student_number}
                        </TableCell>
                        <TableCell className="font-medium">
                          {student.first_name} {student.last_name}
                        </TableCell>
                        <TableCell>
                          {student.gender || "-"}
                        </TableCell>
                        <TableCell>
                          {student.parent_name || "-"}
                        </TableCell>
                        <TableCell>
                          {student.parent_phone || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">No students in this class</p>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
