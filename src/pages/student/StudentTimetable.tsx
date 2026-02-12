import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export default function StudentTimetable() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;
      const { data: access } = await supabase
        .from("student_access").select("student_id").eq("user_id", user.id).maybeSingle();
      if (!access) { setLoading(false); return; }

      const { data: student } = await supabase
        .from("students").select("class_id").eq("id", access.student_id).maybeSingle();
      if (!student?.class_id) { setLoading(false); return; }

      const { data } = await supabase
        .from("timetable")
        .select("*")
        .eq("class_id", student.class_id)
        .order("day_of_week")
        .order("start_time");

      setEntries(data || []);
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

  const grouped = dayNames.map((day, i) => ({
    day,
    slots: entries.filter(e => e.day_of_week === i + 1),
  }));

  return (
    <DashboardLayout role="student" userName="Student">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">My Timetable</h1>
          <p className="text-muted-foreground mt-1">Your weekly class schedule</p>
        </div>

        <div className="grid gap-4">
          {grouped.map(({ day, slots }) => (
            <Card key={day}>
              <CardHeader className="py-3">
                <CardTitle className="text-lg">{day}</CardTitle>
              </CardHeader>
              <CardContent>
                {slots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No classes</p>
                ) : (
                  <div className="grid gap-2">
                    {slots.map(s => (
                      <div key={s.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <div>
                          <p className="font-medium">{s.subject}</p>
                          {s.room && <p className="text-xs text-muted-foreground">Room: {s.room}</p>}
                        </div>
                        <span className="text-sm font-mono">{s.start_time} - {s.end_time}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
