import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, Users, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";

interface Class {
  id: string;
  name: string;
  grade_level: string;
  section: string | null;
  student_count?: number;
}

export default function TeacherClasses() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, schoolId } = useAuth();

  useEffect(() => {
    const fetchClasses = async () => {
      if (!user || !schoolId) return;
      
      setLoading(true);
      
      // Get classes where this teacher is assigned
      const { data, error } = await supabase
        .from("classes")
        .select("*")
        .eq("school_id", schoolId)
        .eq("teacher_id", user.id);

      if (error) {
        console.error("Error:", error);
      } else {
        // Get student counts for each class
        const classesWithCounts = await Promise.all(
          (data || []).map(async (cls) => {
            const { count } = await supabase
              .from("students")
              .select("*", { count: "exact", head: true })
              .eq("class_id", cls.id);
            return { ...cls, student_count: count || 0 };
          })
        );
        setClasses(classesWithCounts);
      }
      
      setLoading(false);
    };

    fetchClasses();
  }, [user, schoolId]);

  return (
    <DashboardLayout role="teacher" userName="Teacher">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">My Classes</h1>
          <p className="text-muted-foreground mt-1">
            View and manage your assigned classes.
          </p>
        </div>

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
                    <BookOpen className="h-5 w-5 text-muted-foreground" />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Grade: {cls.grade_level} {cls.section && `- ${cls.section}`}
                    </p>
                    <div className="flex items-center gap-2 text-sm">
                      <Users className="h-4 w-4" />
                      <span>{cls.student_count} students</span>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button asChild size="sm" className="flex-1">
                      <Link to={`/teacher/register?class=${cls.id}`}>
                        Mark Attendance
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
