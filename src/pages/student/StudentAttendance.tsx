import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  present: "default",
  absent: "destructive",
  late: "secondary",
  excused: "outline",
};

export default function StudentAttendance() {
  const { user } = useAuth();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;
      const { data: access } = await supabase
        .from("student_access").select("student_id").eq("user_id", user.id).maybeSingle();
      if (!access) { setLoading(false); return; }

      const { data } = await supabase
        .from("attendance")
        .select("*, classes(name)")
        .eq("student_id", access.student_id)
        .order("date", { ascending: false })
        .limit(100);

      setRecords(data || []);
      setLoading(false);
    };
    fetchData();
  }, [user]);

  if (loading) {
    return (
      <DashboardLayout role="student" userName="Student">
        <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>
      </DashboardLayout>
    );
  }

  const present = records.filter(r => r.status === "present").length;
  const total = records.length;
  const rate = total > 0 ? ((present / total) * 100).toFixed(1) : "0";

  return (
    <DashboardLayout role="student" userName="Student">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">My Attendance</h1>
          <p className="text-muted-foreground mt-1">Attendance rate: {rate}% ({present}/{total} days present)</p>
        </div>

        <Card>
          <CardHeader><CardTitle>Attendance Records</CardTitle></CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No attendance records yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map(r => (
                    <TableRow key={r.id}>
                      <TableCell>{new Date(r.date).toLocaleDateString()}</TableCell>
                      <TableCell>{r.classes?.name || "-"}</TableCell>
                      <TableCell>
                        <Badge variant={statusColors[r.status] || "secondary"}>{r.status}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{r.notes || "-"}</TableCell>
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
