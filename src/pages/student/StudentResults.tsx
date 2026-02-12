import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

export default function StudentResults() {
  const { user } = useAuth();
  const [results, setResults] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [studentId, setStudentId] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;

      const { data: access } = await supabase
        .from("student_access")
        .select("student_id, school_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!access) { setLoading(false); return; }
      setStudentId(access.student_id);

      const [resultsRes, examsRes] = await Promise.all([
        supabase.from("student_results")
          .select("*, subjects(name, curriculum), exams(name, exam_type, curriculum)")
          .eq("student_id", access.student_id)
          .order("created_at", { ascending: false }),
        supabase.from("exams")
          .select("*")
          .eq("school_id", access.school_id)
          .order("created_at", { ascending: false }),
      ]);

      setResults(resultsRes.data || []);
      setExams(examsRes.data || []);
      setLoading(false);
    };

    fetchData();
  }, [user]);

  const filtered = selectedExam === "all" ? results : results.filter(r => r.exam_id === selectedExam);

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
    <DashboardLayout role="student" userName="Student">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">My Results</h1>
            <p className="text-muted-foreground mt-1">View your academic performance</p>
          </div>
          <Select value={selectedExam} onValueChange={setSelectedExam}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Filter by exam" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Exams</SelectItem>
              {exams.map(e => (
                <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Academic Results</CardTitle>
          </CardHeader>
          <CardContent>
            {filtered.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No results available yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Curriculum</TableHead>
                    <TableHead>Exam</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Comment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(r => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.subjects?.name}</TableCell>
                      <TableCell>{r.subjects?.curriculum || "ZIMSEC"}</TableCell>
                      <TableCell>{r.exams?.name}</TableCell>
                      <TableCell>{r.score ?? "-"}</TableCell>
                      <TableCell className="font-semibold">{r.grade || "-"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{r.teacher_comment || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
