import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { Progress } from "@/components/ui/progress";
import { Loader2, FileText, CheckCircle, Eye, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";

interface ClassReport {
  class_id: string;
  class_name: string;
  grade_level: string;
  total_students: number;
  students_with_all_marks: number;
  total_subjects: number;
  is_published: boolean;
  published_at: string | null;
  report_id: string | null;
}

interface StudentReportRow {
  student_id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  subjects: { name: string; score: number | null; grade: string | null; comment: string | null }[];
  average: number | null;
}

export default function AdminReports() {
  const { schoolId, user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState("");
  const [classReports, setClassReports] = useState<ClassReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [selectedClassForDetail, setSelectedClassForDetail] = useState<string | null>(null);
  const [detailRows, setDetailRows] = useState<StudentReportRow[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    const fetchInitial = async () => {
      if (!schoolId) return;
      const [examsRes, classesRes, subjectsRes] = await Promise.all([
        supabase.from("exams").select("*").eq("school_id", schoolId).order("created_at", { ascending: false }),
        supabase.from("classes").select("id, name, grade_level").eq("school_id", schoolId).order("grade_level"),
        supabase.from("subjects").select("id, name, code").eq("school_id", schoolId),
      ]);
      setExams(examsRes.data || []);
      setClasses(classesRes.data || []);
      setSubjects(subjectsRes.data || []);
      setLoading(false);
    };
    fetchInitial();
  }, [schoolId]);

  const fetchClassReports = async () => {
    if (!selectedExam || !schoolId) return;
    setLoadingReports(true);

    const subjectCount = subjects.length;

    // For each class, count students and how many have ALL marks
    const reports: ClassReport[] = [];

    for (const cls of classes) {
      const { count: studentCount } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("class_id", cls.id)
        .eq("status", "active");

      const { data: results } = await supabase
        .from("student_results")
        .select("student_id, subject_id")
        .eq("exam_id", selectedExam)
        .eq("school_id", schoolId)
        .in("student_id", (
          await supabase.from("students").select("id").eq("class_id", cls.id).eq("status", "active")
        ).data?.map(s => s.id) || []);

      // Count students with marks for ALL subjects
      const marksByStudent = new Map<string, Set<string>>();
      (results || []).forEach(r => {
        if (!marksByStudent.has(r.student_id)) marksByStudent.set(r.student_id, new Set());
        marksByStudent.get(r.student_id)!.add(r.subject_id);
      });

      const studentsWithAllMarks = Array.from(marksByStudent.values()).filter(
        subs => subs.size >= subjectCount
      ).length;

      // Check publishing status
      const { data: pubData } = await supabase
        .from("report_publishing")
        .select("*")
        .eq("exam_id", selectedExam)
        .eq("class_id", cls.id)
        .maybeSingle();

      reports.push({
        class_id: cls.id,
        class_name: cls.name,
        grade_level: cls.grade_level,
        total_students: studentCount || 0,
        students_with_all_marks: studentsWithAllMarks,
        total_subjects: subjectCount,
        is_published: pubData?.is_published || false,
        published_at: pubData?.published_at || null,
        report_id: pubData?.id || null,
      });
    }

    setClassReports(reports);
    setLoadingReports(false);
  };

  useEffect(() => {
    if (selectedExam) fetchClassReports();
  }, [selectedExam]);

  const handlePublish = async (report: ClassReport) => {
    if (!schoolId || !user) return;

    try {
      if (report.report_id) {
        await supabase.from("report_publishing").update({
          is_published: true,
          published_at: new Date().toISOString(),
          published_by: user.id,
          total_students: report.total_students,
          students_with_marks: report.students_with_all_marks,
        }).eq("id", report.report_id);
      } else {
        await supabase.from("report_publishing").insert({
          school_id: schoolId,
          exam_id: selectedExam,
          class_id: report.class_id,
          is_published: true,
          published_at: new Date().toISOString(),
          published_by: user.id,
          total_students: report.total_students,
          students_with_marks: report.students_with_all_marks,
        });
      }
      toast({ title: "Report published", description: `${report.class_name} results are now visible to students.` });
      fetchClassReports();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleUnpublish = async (report: ClassReport) => {
    if (!report.report_id) return;
    await supabase.from("report_publishing").update({ is_published: false, published_at: null }).eq("id", report.report_id);
    toast({ title: "Report unpublished" });
    fetchClassReports();
  };

  const viewClassDetail = async (classId: string) => {
    if (!selectedExam || !schoolId) return;
    setSelectedClassForDetail(classId);
    setLoadingDetail(true);

    const { data: students } = await supabase
      .from("students")
      .select("id, student_number, first_name, last_name")
      .eq("class_id", classId)
      .eq("status", "active")
      .order("last_name");

    const studentIds = students?.map(s => s.id) || [];

    const { data: results } = await supabase
      .from("student_results")
      .select("*, subjects(name)")
      .eq("exam_id", selectedExam)
      .eq("school_id", schoolId)
      .in("student_id", studentIds);

    const rows: StudentReportRow[] = (students || []).map(s => {
      const studentResults = (results || []).filter(r => r.student_id === s.id);
      const subs = studentResults.map(r => ({
        name: r.subjects?.name || "Unknown",
        score: r.score,
        grade: r.grade,
        comment: r.teacher_comment,
      }));
      const scores = subs.filter(sub => sub.score !== null).map(sub => sub.score!);
      const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
      return { student_id: s.id, student_number: s.student_number, first_name: s.first_name, last_name: s.last_name, subjects: subs, average: avg };
    });

    setDetailRows(rows.sort((a, b) => (b.average ?? 0) - (a.average ?? 0)));
    setLoadingDetail(false);
  };

  const generatePDF = (student: StudentReportRow, className: string) => {
    const doc = new jsPDF();
    const exam = exams.find(e => e.id === selectedExam);

    doc.setFontSize(18);
    doc.text("Student Report Card", 105, 20, { align: "center" });
    doc.setFontSize(12);
    doc.text(`Exam: ${exam?.name || ""}`, 105, 30, { align: "center" });
    doc.text(`Class: ${className}`, 105, 37, { align: "center" });

    doc.setFontSize(14);
    doc.text(`${student.first_name} ${student.last_name}`, 20, 52);
    doc.setFontSize(10);
    doc.text(`Student #: ${student.student_number}`, 20, 59);

    let y = 72;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Subject", 20, y);
    doc.text("Score", 110, y);
    doc.text("Grade", 140, y);
    doc.text("Comment", 160, y);
    y += 2;
    doc.line(20, y, 190, y);
    y += 6;

    doc.setFont("helvetica", "normal");
    student.subjects.forEach(sub => {
      doc.text(sub.name, 20, y);
      doc.text(String(sub.score ?? "-"), 110, y);
      doc.text(sub.grade || "-", 140, y);
      doc.text((sub.comment || "-").substring(0, 30), 160, y);
      y += 7;
    });

    y += 5;
    doc.setFont("helvetica", "bold");
    doc.text(`Average: ${student.average?.toFixed(1) ?? "N/A"}`, 20, y);

    doc.save(`Report_${student.first_name}_${student.last_name}.pdf`);
  };

  const selectedClassName = classes.find(c => c.id === selectedClassForDetail)?.name || "";

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Reports & Marks</h1>
          <p className="text-muted-foreground mt-1">
            Track marks entry progress and publish student reports.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex-1 max-w-sm">
                <label className="text-sm font-medium mb-2 block">Select Exam</label>
                <Select value={selectedExam} onValueChange={v => { setSelectedExam(v); setSelectedClassForDetail(null); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an exam" />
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

        {selectedExam && (
          <Card>
            <CardHeader>
              <CardTitle>Marks Progress by Class</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingReports ? (
                <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
              ) : classReports.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No classes found.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Class</TableHead>
                      <TableHead>Grade</TableHead>
                      <TableHead>Students</TableHead>
                      <TableHead>Marks Progress</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {classReports.map(report => {
                      const pct = report.total_students > 0 ? Math.round((report.students_with_all_marks / report.total_students) * 100) : 0;
                      const allComplete = report.students_with_all_marks === report.total_students && report.total_students > 0;
                      return (
                        <TableRow key={report.class_id}>
                          <TableCell className="font-medium">{report.class_name}</TableCell>
                          <TableCell>{report.grade_level}</TableCell>
                          <TableCell>{report.total_students}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress value={pct} className="w-24" />
                              <span className="text-sm text-muted-foreground">{report.students_with_all_marks}/{report.total_students}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {report.is_published ? (
                              <Badge variant="default">Published</Badge>
                            ) : allComplete ? (
                              <Badge variant="secondary">Ready</Badge>
                            ) : (
                              <Badge variant="outline">Incomplete</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button size="sm" variant="outline" onClick={() => viewClassDetail(report.class_id)}>
                                <Eye className="h-3 w-3 mr-1" /> View
                              </Button>
                              {report.is_published ? (
                                <Button size="sm" variant="ghost" onClick={() => handleUnpublish(report)}>
                                  Unpublish
                                </Button>
                              ) : (
                                <Button size="sm" onClick={() => handlePublish(report)} disabled={!allComplete}>
                                  <Send className="h-3 w-3 mr-1" /> Publish
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Class detail view */}
        {selectedClassForDetail && (
          <Card>
            <CardHeader>
              <CardTitle>Marks Detail — {selectedClassName}</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingDetail ? (
                <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
              ) : detailRows.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No students found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>#</TableHead>
                        <TableHead>Student</TableHead>
                        {subjects.map(s => (
                          <TableHead key={s.id} className="text-center text-xs">{s.code || s.name}</TableHead>
                        ))}
                        <TableHead className="text-center">Average</TableHead>
                        <TableHead>PDF</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailRows.map((row, idx) => (
                        <TableRow key={row.student_id}>
                          <TableCell>{idx + 1}</TableCell>
                          <TableCell className="font-medium whitespace-nowrap">
                            {row.first_name} {row.last_name}
                          </TableCell>
                          {subjects.map(s => {
                            const subResult = row.subjects.find(rs => rs.name === s.name);
                            return (
                              <TableCell key={s.id} className="text-center">
                                {subResult?.score !== null && subResult?.score !== undefined ? (
                                  <span>{subResult.score} <span className="text-xs text-muted-foreground">({subResult.grade})</span></span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </TableCell>
                            );
                          })}
                          <TableCell className="text-center font-semibold">
                            {row.average?.toFixed(1) ?? "-"}
                          </TableCell>
                          <TableCell>
                            <Button size="sm" variant="ghost" onClick={() => generatePDF(row, selectedClassName)}>
                              <FileText className="h-3 w-3" />
                            </Button>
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
