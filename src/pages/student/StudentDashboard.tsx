import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, BookOpen, DollarSign, ClipboardList, Bell } from "lucide-react";

export default function StudentDashboard() {
  const { user } = useAuth();
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ results: 0, balance: 0, attendance: 0, announcements: 0 });

  useEffect(() => {
    const fetchStudentData = async () => {
      if (!user) return;

      // Get student record via student_access
      const { data: access } = await supabase
        .from("student_access")
        .select("student_id, school_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!access) { setLoading(false); return; }

      const { data: studentData } = await supabase
        .from("students")
        .select("*, classes(name, grade_level)")
        .eq("id", access.student_id)
        .maybeSingle();

      setStudent(studentData);

      // Fetch stats in parallel
      const [resultsRes, billsRes, attendanceRes, announcementsRes] = await Promise.all([
        supabase.from("student_results").select("id", { count: "exact", head: true }).eq("student_id", access.student_id),
        supabase.from("student_bills").select("balance").eq("student_id", access.student_id),
        supabase.from("attendance").select("id", { count: "exact", head: true }).eq("student_id", access.student_id),
        supabase.from("announcements").select("id", { count: "exact", head: true }).eq("school_id", access.school_id),
      ]);

      const totalBalance = billsRes.data?.reduce((sum, b) => sum + (Number(b.balance) || 0), 0) || 0;

      setStats({
        results: resultsRes.count || 0,
        balance: totalBalance,
        attendance: attendanceRes.count || 0,
        announcements: announcementsRes.count || 0,
      });

      setLoading(false);
    };

    fetchStudentData();
  }, [user]);

  if (loading) {
    return (
      <DashboardLayout role="student" userName="Student">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="student" userName={student ? `${student.first_name} ${student.last_name}` : "Student"}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Welcome, {student?.first_name || "Student"}!</h1>
          <p className="text-muted-foreground mt-1">
            {student?.classes?.name ? `${student.classes.grade_level} - ${student.classes.name}` : "Student Portal"}
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Results</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.results}</div>
              <p className="text-xs text-muted-foreground">Total results recorded</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Balance</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${stats.balance.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">Outstanding fees</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Attendance</CardTitle>
              <ClipboardList className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.attendance}</div>
              <p className="text-xs text-muted-foreground">Days recorded</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Announcements</CardTitle>
              <Bell className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.announcements}</div>
              <p className="text-xs text-muted-foreground">School announcements</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
