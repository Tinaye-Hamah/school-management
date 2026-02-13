import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { Loader2, Save, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface StudentMark {
  student_id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  score: number | null;
  grade: string | null;
  teacher_comment: string | null;
  result_id: string | null;
}

export default function TeacherMarksEntry() {
  const { user, schoolId } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [gradingScales, setGradingScales] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedExam, setSelectedExam] = useState("");
  const [studentMarks, setStudentMarks] = useState<StudentMark[]>([]);
  const [loadingMarks, setLoadingMarks] = useState(false);

  useEffect(() => {
    const fetchInitialData = async () => {
      if (!user || !schoolId) return;
      setLoading(true);

      const { data: teacher } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .eq("school_id", schoolId)
        .maybeSingle();

      if (!teacher) { setLoading(false); return; }
      setTeacherId(teacher.id);

      // Fetch classes, subjects, exams, grading scales in parallel
      const [classTeachersRes, teacherSubjectsRes, examsRes, gradingRes] = await Promise.all([
        supabase.from("class_teachers").select("class_id").eq("teacher_id", teacher.id),
        supabase.from("teacher_subjects").select("subject_id").eq("teacher_id", teacher.id),
        supabase.from("exams").select("*").eq("school_id", schoolId).order("created_at", { ascending: false }),
        supabase.from("grading_scales").select("*").eq("school_id", schoolId).order("min_score", { ascending: false }),
      ]);

      const classIds = classTeachersRes.data?.map(ct => ct.class_id) || [];
      const subjectIds = teacherSubjectsRes.data?.map(ts => ts.subject_id) || [];

      if (classIds.length > 0) {
        const { data: classesData } = await supabase
          .from("classes").select("id, name, grade_level").in("id", classIds);
        setClasses(classesData || []);
      }

      if (subjectIds.length > 0) {
        const { data: subjectsData } = await supabase
          .from("subjects").select("id, name, code, curriculum").in("id", subjectIds);
        setSubjects(subjectsData || []);
      }

      setExams(examsRes.data || []);
      setGradingScales(gradingRes.data || []);
      setLoading(false);
    };

    fetchInitialData();
  }, [user, schoolId]);

  const fetchStudentMarks = async () => {
    if (!selectedClass || !selectedSubject || !selectedExam || !schoolId) return;
    setLoadingMarks(true);

    // Fetch students in the class
    const { data: students } = await supabase
      .from("students")
      .select("id, student_number, first_name, last_name")
      .eq("class_id", selectedClass)
      .eq("status", "active")
      .order("last_name");

    // Fetch existing results
    const { data: existingResults } = await supabase
      .from("student_results")
      .select("*")
      .eq("exam_id", selectedExam)
      .eq("subject_id", selectedSubject)
      .eq("school_id", schoolId);

    const resultsMap = new Map(existingResults?.map(r => [r.student_id, r]) || []);

    const marks: StudentMark[] = (students || []).map(s => {
      const existing = resultsMap.get(s.id);
      return {
        student_id: s.id,
        student_number: s.student_number,
        first_name: s.first_name,
        last_name: s.last_name,
        score: existing?.score ?? null,
        grade: existing?.grade ?? null,
        teacher_comment: existing?.teacher_comment ?? null,
        result_id: existing?.id ?? null,
      };
    });

    setStudentMarks(marks);
    setLoadingMarks(false);
  };

  useEffect(() => {
    if (selectedClass && selectedSubject && selectedExam) {
      fetchStudentMarks();
    }
  }, [selectedClass, selectedSubject, selectedExam]);

  const autoGrade = (score: number): string => {
    const exam = exams.find(e => e.id === selectedExam);
    const curriculum = exam?.curriculum || "ZIMSEC";
    const scales = gradingScales.filter(g => g.curriculum === curriculum);
    
    if (scales.length === 0) {
      // Default grading
      if (score >= 80) return "A";
      if (score >= 60) return "B";
      if (score >= 50) return "C";
      if (score >= 40) return "D";
      return "F";
    }

    const matched = scales.find(g => score >= g.min_score && score <= g.max_score);
    return matched?.grade_label || "-";
  };

  const updateMark = (index: number, field: keyof StudentMark, value: any) => {
    setStudentMarks(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      
      if (field === "score" && value !== null && value !== "") {
        updated[index].grade = autoGrade(Number(value));
      }
      
      return updated;
    });
  };

  const handleSaveAll = async () => {
    if (!user || !schoolId || !selectedExam || !selectedSubject) return;
    setSaving(true);

    try {
      const toUpsert = studentMarks
        .filter(m => m.score !== null && m.score !== undefined)
        .map(m => ({
          ...(m.result_id ? { id: m.result_id } : {}),
          school_id: schoolId,
          student_id: m.student_id,
          exam_id: selectedExam,
          subject_id: selectedSubject,
          score: m.score,
          grade: m.grade,
          teacher_comment: m.teacher_comment,
          recorded_by: user.id,
        }));

      if (toUpsert.length === 0) {
        toast({ title: "No marks to save", variant: "destructive" });
        setSaving(false);
        return;
      }

      // Separate inserts and updates
      const toInsert = toUpsert.filter(m => !('id' in m && m.id));
      const toUpdate = toUpsert.filter(m => 'id' in m && m.id);

      if (toInsert.length > 0) {
        const { error } = await supabase.from("student_results").insert(toInsert);
        if (error) throw error;
      }

      for (const item of toUpdate) {
        const { id, ...rest } = item;
        const { error } = await supabase.from("student_results").update(rest).eq("id", id);
        if (error) throw error;
      }

      toast({ title: "Marks saved successfully", description: `${toUpsert.length} student marks saved.` });
      fetchStudentMarks(); // Refresh to get IDs
    } catch (error: any) {
      toast({ title: "Error saving marks", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const filledCount = studentMarks.filter(m => m.score !== null && m.score !== undefined && String(m.score) !== "").length;

  if (loading) {
    return (
      <DashboardLayout role="teacher" userName="Teacher">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="teacher" userName="Teacher">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Enter Marks</h1>
          <p className="text-muted-foreground mt-1">
            Select a class, subject, and exam to enter student marks.
          </p>
        </div>

        {/* Selection filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="text-sm font-medium mb-2 block">Class</label>
                <Select value={selectedClass} onValueChange={setSelectedClass}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name} ({c.grade_level})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Subject</label>
                <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.name} ({s.curriculum})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Exam</label>
                <Select value={selectedExam} onValueChange={setSelectedExam}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select exam" />
                  </SelectTrigger>
                  <SelectContent>
                    {exams.map(e => (
                      <SelectItem key={e.id} value={e.id}>{e.name} ({e.curriculum})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Marks entry table */}
        {selectedClass && selectedSubject && selectedExam && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Student Marks</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {filledCount} / {studentMarks.length} marks entered
                </p>
              </div>
              <Button onClick={handleSaveAll} disabled={saving || filledCount === 0}>
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Save All Marks
              </Button>
            </CardHeader>
            <CardContent>
              {loadingMarks ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : studentMarks.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No active students in this class.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">#</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead className="w-24">Score</TableHead>
                        <TableHead className="w-20">Grade</TableHead>
                        <TableHead>Comment</TableHead>
                        <TableHead className="w-16">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {studentMarks.map((mark, index) => (
                        <TableRow key={mark.student_id}>
                          <TableCell className="font-mono text-xs">{index + 1}</TableCell>
                          <TableCell className="font-medium">
                            {mark.first_name} {mark.last_name}
                            <span className="block text-xs text-muted-foreground">{mark.student_number}</span>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              value={mark.score ?? ""}
                              onChange={e => updateMark(index, "score", e.target.value === "" ? null : Number(e.target.value))}
                              className="w-20 h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Badge variant={mark.grade ? "secondary" : "outline"}>
                              {mark.grade || "-"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Input
                              value={mark.teacher_comment ?? ""}
                              onChange={e => updateMark(index, "teacher_comment", e.target.value || null)}
                              placeholder="Optional comment"
                              className="h-8 text-sm"
                            />
                          </TableCell>
                          <TableCell>
                            {mark.result_id ? (
                              <CheckCircle className="h-4 w-4 text-primary" />
                            ) : mark.score !== null ? (
                              <Badge variant="outline" className="text-xs">New</Badge>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
