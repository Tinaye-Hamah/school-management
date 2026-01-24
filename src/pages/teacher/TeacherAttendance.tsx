import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ClipboardCheck, Loader2, Save, Check, X, Clock, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { useSearchParams } from "react-router-dom";

interface Class {
  id: string;
  name: string;
  grade_level: string;
}

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  student_number: string;
}

type AttendanceStatus = "present" | "absent" | "late" | "excused";

interface AttendanceRecord {
  student_id: string;
  status: AttendanceStatus;
}

export default function TeacherAttendance() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingAttendance, setExistingAttendance] = useState<string[]>([]);

  const { toast } = useToast();
  const { user, schoolId } = useAuth();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const fetchClasses = async () => {
      if (!user || !schoolId) return;
      
      const { data } = await supabase
        .from("classes")
        .select("id, name, grade_level")
        .eq("school_id", schoolId)
        .eq("teacher_id", user.id);

      setClasses(data || []);
      
      // Check for class param in URL
      const classParam = searchParams.get("class");
      if (classParam && data?.find(c => c.id === classParam)) {
        setSelectedClass(classParam);
      }
      
      setLoading(false);
    };

    fetchClasses();
  }, [user, schoolId, searchParams]);

  useEffect(() => {
    const fetchStudentsAndAttendance = async () => {
      if (!selectedClass || !schoolId) return;
      
      setLoading(true);

      // Fetch students
      const { data: studentsData } = await supabase
        .from("students")
        .select("id, first_name, last_name, student_number")
        .eq("class_id", selectedClass)
        .eq("status", "active")
        .order("first_name");

      setStudents(studentsData || []);

      // Initialize attendance (default to present)
      const initialAttendance: Record<string, AttendanceStatus> = {};
      studentsData?.forEach((s) => {
        initialAttendance[s.id] = "present";
      });

      // Check for existing attendance records
      const { data: existingData } = await supabase
        .from("attendance")
        .select("student_id, status")
        .eq("class_id", selectedClass)
        .eq("date", selectedDate);

      if (existingData && existingData.length > 0) {
        existingData.forEach((record) => {
          initialAttendance[record.student_id] = record.status as AttendanceStatus;
        });
        setExistingAttendance(existingData.map((r) => r.student_id));
      } else {
        setExistingAttendance([]);
      }

      setAttendance(initialAttendance);
      setLoading(false);
    };

    fetchStudentsAndAttendance();
  }, [selectedClass, selectedDate, schoolId]);

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendance((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleSave = async () => {
    if (!selectedClass || !user || !schoolId) return;
    
    setSaving(true);

    try {
      const records = Object.entries(attendance).map(([studentId, status]) => ({
        school_id: schoolId,
        class_id: selectedClass,
        student_id: studentId,
        date: selectedDate,
        status,
        marked_by: user.id,
      }));

      // Delete existing records for this date/class
      await supabase
        .from("attendance")
        .delete()
        .eq("class_id", selectedClass)
        .eq("date", selectedDate);

      // Insert new records
      const { error } = await supabase.from("attendance").insert(records);

      if (error) throw error;

      toast({ title: "Attendance saved successfully" });
      setExistingAttendance(Object.keys(attendance));
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const getStatusIcon = (status: AttendanceStatus) => {
    switch (status) {
      case "present": return <Check className="h-4 w-4" />;
      case "absent": return <X className="h-4 w-4" />;
      case "late": return <Clock className="h-4 w-4" />;
      case "excused": return <AlertCircle className="h-4 w-4" />;
    }
  };

  const statusOptions: AttendanceStatus[] = ["present", "absent", "late", "excused"];

  const summary = {
    present: Object.values(attendance).filter((s) => s === "present").length,
    absent: Object.values(attendance).filter((s) => s === "absent").length,
    late: Object.values(attendance).filter((s) => s === "late").length,
    excused: Object.values(attendance).filter((s) => s === "excused").length,
  };

  return (
    <DashboardLayout role="teacher" userName="Teacher">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Attendance Register</h1>
          <p className="text-muted-foreground mt-1">
            Mark daily attendance for your classes.
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap gap-4">
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select class" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((cls) => (
                <SelectItem key={cls.id} value={cls.id}>
                  {cls.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="flex h-10 w-[180px] rounded-md border border-input bg-background px-3 py-2 text-sm"
          />

          {selectedClass && students.length > 0 && (
            <Button onClick={handleSave} disabled={saving} className="ml-auto">
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Attendance
            </Button>
          )}
        </div>

        {/* Summary Cards */}
        {selectedClass && students.length > 0 && (
          <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-success">{summary.present}</div>
                <p className="text-sm text-muted-foreground">Present</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-destructive">{summary.absent}</div>
                <p className="text-sm text-muted-foreground">Absent</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-warning">{summary.late}</div>
                <p className="text-sm text-muted-foreground">Late</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-muted-foreground">{summary.excused}</div>
                <p className="text-sm text-muted-foreground">Excused</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Attendance Table */}
        {!selectedClass ? (
          <Card>
            <CardContent className="py-12 text-center">
              <ClipboardCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Select a class to mark attendance</p>
            </CardContent>
          </Card>
        ) : loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : students.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <ClipboardCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No students in this class</p>
            </CardContent>
          </Card>
        ) : (
          <div className="card-elevated">
            {existingAttendance.length > 0 && (
              <div className="p-4 bg-muted/50 border-b">
                <Badge>Attendance already marked for this date</Badge>
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Student Number</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student, index) => (
                  <TableRow key={student.id}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell className="font-mono text-sm">
                      {student.student_number}
                    </TableCell>
                    <TableCell className="font-medium">
                      {student.first_name} {student.last_name}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {statusOptions.map((status) => (
                          <Button
                            key={status}
                            variant={attendance[student.id] === status ? "default" : "outline"}
                            size="sm"
                            onClick={() => handleStatusChange(student.id, status)}
                            className={
                              attendance[student.id] === status
                                ? status === "present"
                                  ? "bg-success hover:bg-success/90"
                                  : status === "absent"
                                  ? "bg-destructive hover:bg-destructive/90"
                                  : status === "late"
                                  ? "bg-warning hover:bg-warning/90"
                                  : ""
                                : ""
                            }
                          >
                            {getStatusIcon(status)}
                            <span className="ml-1 hidden sm:inline capitalize">{status}</span>
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
