import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { GraduationCap, Loader2, ArrowRight, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface ClassInfo {
  id: string;
  name: string;
  grade_level: string;
  student_count?: number;
}

const gradeProgression: Record<string, string> = {
  "ECD A": "ECD B",
  "ECD B": "Grade 1",
  "Grade 1": "Grade 2",
  "Grade 2": "Grade 3",
  "Grade 3": "Grade 4",
  "Grade 4": "Grade 5",
  "Grade 5": "Grade 6",
  "Grade 6": "Grade 7",
  "Grade 7": "Form 1",
  "Form 1": "Form 2",
  "Form 2": "Form 3",
  "Form 3": "Form 4",
  "Form 4": "Form 5",
  "Form 5": "Form 6",
  "Form 6": "Graduated",
};

export function StudentPromotionManager() {
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [promoting, setPromoting] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());

  const { toast } = useToast();
  const { schoolId } = useAuth();

  const fetchClasses = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    
    // Get classes with student counts
    const { data: classData, error } = await supabase
      .from("classes")
      .select("id, name, grade_level")
      .eq("school_id", schoolId)
      .order("grade_level");

    if (error) {
      console.error("Error:", error);
      setLoading(false);
      return;
    }

    // Get student counts for each class
    const classesWithCounts = await Promise.all(
      (classData || []).map(async (cls) => {
        const { count } = await supabase
          .from("students")
          .select("*", { count: "exact", head: true })
          .eq("class_id", cls.id)
          .eq("status", "active");

        return { ...cls, student_count: count || 0 };
      })
    );

    setClasses(classesWithCounts);
    setLoading(false);
  };

  useEffect(() => {
    fetchClasses();
  }, [schoolId]);

  const promoteAllStudents = async () => {
    if (!schoolId) return;
    
    setPromoting(true);

    try {
      // Get all active students with their current class info
      const { data: students, error: studentsError } = await supabase
        .from("students")
        .select("id, class_id")
        .eq("school_id", schoolId)
        .eq("status", "active");

      if (studentsError) throw studentsError;

      let promotedCount = 0;
      let graduatedCount = 0;

      for (const student of students || []) {
        if (!student.class_id) continue;

        // Get the class info separately to avoid the embedding issue
        const { data: classData } = await supabase
          .from("classes")
          .select("grade_level")
          .eq("id", student.class_id)
          .maybeSingle();

        if (!classData) continue;

        const currentGrade = classData.grade_level;
        const nextGrade = gradeProgression[currentGrade];

        if (!nextGrade) continue;

        if (nextGrade === "Graduated") {
          // Mark student as graduated
          await supabase
            .from("students")
            .update({ 
              status: "graduated",
              previous_class_id: student.class_id 
            })
            .eq("id", student.id);
          graduatedCount++;
        } else {
          // Find the next class
          const { data: nextClass } = await supabase
            .from("classes")
            .select("id")
            .eq("school_id", schoolId)
            .eq("grade_level", nextGrade)
            .eq("academic_year", selectedYear)
            .maybeSingle();

          if (nextClass) {
            await supabase
              .from("students")
              .update({ 
                class_id: nextClass.id,
                previous_class_id: student.class_id 
              })
              .eq("id", student.id);
            promotedCount++;
          }
        }
      }

      // Update class academic years
      await supabase
        .from("classes")
        .update({ academic_year: selectedYear })
        .eq("school_id", schoolId);

      toast({
        title: "Promotion complete",
        description: `${promotedCount} students promoted, ${graduatedCount} students graduated.`,
      });

      fetchClasses();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setPromoting(false);
    }
  };

  const totalStudents = classes.reduce((sum, cls) => sum + (cls.student_count || 0), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Student Promotion</CardTitle>
        <CardDescription>
          Promote all students to the next grade level at the beginning of a new academic year.
          Students in the final grade will be marked as graduated.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="stat-card">
                <p className="text-sm text-muted-foreground">Total Classes</p>
                <p className="text-3xl font-bold font-display">{classes.length}</p>
              </div>
              <div className="stat-card">
                <p className="text-sm text-muted-foreground">Active Students</p>
                <p className="text-3xl font-bold font-display">{totalStudents}</p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold">Promotion Preview</h3>
              <div className="grid gap-2">
                {classes.map((cls) => {
                  const nextGrade = gradeProgression[cls.grade_level];
                  return (
                    <div
                      key={cls.id}
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <div>
                          <p className="font-medium">{cls.name}</p>
                          <p className="text-sm text-muted-foreground">{cls.grade_level}</p>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Users className="h-4 w-4" />
                          {cls.student_count} students
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                        <span className={nextGrade === "Graduated" ? "text-amber-600 font-medium" : ""}>
                          {nextGrade || "N/A"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-end gap-4 pt-4 border-t">
              <div className="grid gap-2">
                <Label>New Academic Year</Label>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[0, 1, 2].map((offset) => {
                      const year = new Date().getFullYear() + offset;
                      return (
                        <SelectItem key={year} value={year.toString()}>
                          {year}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button disabled={promoting || totalStudents === 0}>
                    {promoting ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <GraduationCap className="h-4 w-4 mr-2" />
                    )}
                    Promote All Students
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Confirm Bulk Promotion</AlertDialogTitle>
                    <AlertDialogDescription>
                      <div className="space-y-2">
                        <p>This will promote all {totalStudents} active students to the next grade level for academic year {selectedYear}.</p>
                        <p className="text-amber-600 font-medium">
                          ⚠️ This action cannot be easily undone. Make sure you have the correct classes set up for the new academic year.
                        </p>
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={promoteAllStudents}>
                      Promote Students
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
