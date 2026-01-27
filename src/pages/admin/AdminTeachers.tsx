import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Search, GraduationCap, Edit, Trash2, Loader2, BookText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Subject {
  id: string;
  name: string;
  code: string | null;
}

interface TeacherSubject {
  id: string;
  subject_id: string;
  subject?: Subject;
}

interface AssignedClass {
  id: string;
  name: string;
  grade_level: string;
  is_primary: boolean;
}

interface Teacher {
  id: string;
  user_id: string;
  employee_number: string | null;
  subject_specialization: string | null;
  qualification: string | null;
  status: string;
  profiles?: { full_name: string; email: string; phone: string | null } | null;
  teacher_subjects?: TeacherSubject[];
  assigned_classes?: AssignedClass[];
}

export default function AdminTeachers() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);

  const [formData, setFormData] = useState({
    email: "",
    full_name: "",
    phone: "",
    employee_number: "",
    subject_specialization: "",
    qualification: "",
    selected_subjects: [] as string[],
  });

  const { toast } = useToast();
  const { schoolId } = useAuth();

  const fetchSubjects = async () => {
    if (!schoolId) return;
    
    const { data, error } = await supabase
      .from("subjects")
      .select("id, name, code")
      .eq("school_id", schoolId)
      .order("name");

    if (!error && data) {
      setSubjects(data);
    }
  };

  const fetchTeachers = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    
    // Get teachers
    const { data: teachersData, error } = await supabase
      .from("teachers")
      .select("*")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error:", error);
      setTeachers([]);
      setLoading(false);
      return;
    }

    // Fetch profiles, subjects, and classes for each teacher
    if (teachersData && teachersData.length > 0) {
      const userIds = teachersData.map(t => t.user_id);
      const teacherIds = teachersData.map(t => t.id);
      
      // Fetch profiles
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("user_id, full_name, email, phone")
        .in("user_id", userIds);

      // Fetch teacher subjects
      const { data: teacherSubjectsData } = await supabase
        .from("teacher_subjects")
        .select("id, teacher_id, subject_id")
        .in("teacher_id", teacherIds);

      // Fetch subject details
      const subjectIds = teacherSubjectsData?.map(ts => ts.subject_id) || [];
      const { data: subjectDetails } = subjectIds.length > 0 
        ? await supabase
            .from("subjects")
            .select("id, name, code")
            .in("id", subjectIds)
        : { data: [] };

      // Fetch class assignments
      const { data: classTeachersData } = await supabase
        .from("class_teachers")
        .select("teacher_id, class_id, is_primary")
        .in("teacher_id", teacherIds);

      const classIds = classTeachersData?.map(ct => ct.class_id) || [];
      const { data: classDetails } = classIds.length > 0
        ? await supabase
            .from("classes")
            .select("id, name, grade_level")
            .in("id", classIds)
        : { data: [] };

      // Map all data to teachers
      const teachersWithDetails = teachersData.map(teacher => {
        const teacherSubjects = teacherSubjectsData
          ?.filter(ts => ts.teacher_id === teacher.id)
          .map(ts => ({
            ...ts,
            subject: subjectDetails?.find(s => s.id === ts.subject_id)
          })) || [];

        const assignedClasses = classTeachersData
          ?.filter(ct => ct.teacher_id === teacher.id)
          .map(ct => {
            const classInfo = classDetails?.find(c => c.id === ct.class_id);
            return classInfo ? {
              id: classInfo.id,
              name: classInfo.name,
              grade_level: classInfo.grade_level,
              is_primary: ct.is_primary
            } : null;
          })
          .filter(Boolean) as AssignedClass[] || [];

        return {
          ...teacher,
          profiles: profilesData?.find(p => p.user_id === teacher.user_id) || null,
          teacher_subjects: teacherSubjects,
          assigned_classes: assignedClasses,
        };
      });

      setTeachers(teachersWithDetails as Teacher[]);
    } else {
      setTeachers([]);
    }
    
    setLoading(false);
  };

  useEffect(() => {
    fetchSubjects();
    fetchTeachers();
  }, [schoolId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    
    setIsSubmitting(true);

    try {
      if (editingTeacher) {
        // Update teacher record
        const { error } = await supabase
          .from("teachers")
          .update({
            employee_number: formData.employee_number || null,
            subject_specialization: formData.subject_specialization || null,
            qualification: formData.qualification || null,
          })
          .eq("id", editingTeacher.id);

        if (error) throw error;

        // Update subject assignments
        // First, remove existing assignments
        await supabase
          .from("teacher_subjects")
          .delete()
          .eq("teacher_id", editingTeacher.id);

        // Then add new assignments
        if (formData.selected_subjects.length > 0) {
          const subjectsToInsert = formData.selected_subjects.map(subjectId => ({
            teacher_id: editingTeacher.id,
            subject_id: subjectId,
          }));

          const { error: subjectError } = await supabase
            .from("teacher_subjects")
            .insert(subjectsToInsert);

          if (subjectError) {
            console.error("Error assigning subjects:", subjectError);
          }
        }

        toast({ title: "Teacher updated successfully" });
      } else {
        // For new teachers, we create a signup invitation
        toast({
          title: "Teacher invitation",
          description: "Please ask the teacher to sign up with their email, then you can assign them here.",
        });
      }

      setIsDialogOpen(false);
      resetForm();
      fetchTeachers();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to remove this teacher?")) return;

    const { error } = await supabase.from("teachers").delete().eq("id", id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Teacher removed" });
      fetchTeachers();
    }
  };

  const handleEdit = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setFormData({
      email: teacher.profiles?.email || "",
      full_name: teacher.profiles?.full_name || "",
      phone: teacher.profiles?.phone || "",
      employee_number: teacher.employee_number || "",
      subject_specialization: teacher.subject_specialization || "",
      qualification: teacher.qualification || "",
      selected_subjects: teacher.teacher_subjects?.map(ts => ts.subject_id) || [],
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      email: "",
      full_name: "",
      phone: "",
      employee_number: "",
      subject_specialization: "",
      qualification: "",
      selected_subjects: [],
    });
    setEditingTeacher(null);
  };

  const toggleSubject = (subjectId: string) => {
    setFormData(prev => ({
      ...prev,
      selected_subjects: prev.selected_subjects.includes(subjectId)
        ? prev.selected_subjects.filter(id => id !== subjectId)
        : [...prev.selected_subjects, subjectId]
    }));
  };

  const filteredTeachers = teachers.filter((t) => {
    const name = t.profiles?.full_name || "";
    const email = t.profiles?.email || "";
    return (
      name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Teachers</h1>
            <p className="text-muted-foreground mt-1">
              Manage teaching staff and their subject assignments.
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Teacher
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>
                    {editingTeacher ? "Edit Teacher" : "Add Teacher"}
                  </DialogTitle>
                  <DialogDescription>
                    {editingTeacher
                      ? "Update teacher information and subject assignments."
                      : "Teachers need to sign up first, then you can update their details here."}
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
                  {editingTeacher && (
                    <>
                      <div className="grid gap-2">
                        <Label>Name</Label>
                        <Input value={formData.full_name} readOnly className="bg-muted" />
                      </div>
                      <div className="grid gap-2">
                        <Label>Email</Label>
                        <Input value={formData.email} readOnly className="bg-muted" />
                      </div>
                    </>
                  )}
                  <div className="grid gap-2">
                    <Label>Employee Number</Label>
                    <Input
                      value={formData.employee_number}
                      onChange={(e) => setFormData({ ...formData, employee_number: e.target.value })}
                      placeholder="Auto-generated if left empty"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Subject Specialization</Label>
                    <Input
                      value={formData.subject_specialization}
                      onChange={(e) => setFormData({ ...formData, subject_specialization: e.target.value })}
                      placeholder="e.g., Mathematics"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Qualification</Label>
                    <Input
                      value={formData.qualification}
                      onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                      placeholder="e.g., B.Ed, M.Ed"
                    />
                  </div>

                  {/* Subject Assignment Section */}
                  {editingTeacher && (
                    <div className="grid gap-2">
                      <Label className="flex items-center gap-2">
                        <BookText className="h-4 w-4" />
                        Assign Subjects
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Select subjects this teacher can teach.
                      </p>
                      <div className="max-h-40 overflow-y-auto border rounded-md p-2 space-y-2">
                        {subjects.length === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-2">
                            No subjects available. Add subjects first.
                          </p>
                        ) : (
                          subjects.map((subject) => (
                            <div key={subject.id} className="flex items-center space-x-2">
                              <Checkbox
                                id={`subject-${subject.id}`}
                                checked={formData.selected_subjects.includes(subject.id)}
                                onCheckedChange={() => toggleSubject(subject.id)}
                              />
                              <label htmlFor={`subject-${subject.id}`} className="text-sm cursor-pointer flex-1">
                                {subject.name}
                                {subject.code && (
                                  <span className="text-muted-foreground ml-2 font-mono text-xs">
                                    ({subject.code})
                                  </span>
                                )}
                              </label>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* Assigned Classes (Read-only) */}
                  {editingTeacher && editingTeacher.assigned_classes && editingTeacher.assigned_classes.length > 0 && (
                    <div className="grid gap-2">
                      <Label>Assigned Classes</Label>
                      <div className="flex flex-wrap gap-1 p-2 border rounded-md bg-muted/50">
                        {editingTeacher.assigned_classes.map((cls) => (
                          <Badge 
                            key={cls.id} 
                            variant={cls.is_primary ? "default" : "secondary"}
                          >
                            {cls.name} ({cls.grade_level})
                            {cls.is_primary && " ★"}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Manage class assignments from the Classes page.
                      </p>
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {editingTeacher ? "Update" : "Add Teacher"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search teachers..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="card-elevated">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee #</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Subjects</TableHead>
                <TableHead>Classes</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filteredTeachers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <GraduationCap className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No teachers found</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Teachers will appear here after they sign up and are assigned to your school.
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredTeachers.map((teacher) => (
                  <TableRow key={teacher.id}>
                    <TableCell className="font-mono text-sm">
                      {teacher.employee_number || "-"}
                    </TableCell>
                    <TableCell className="font-medium">
                      {teacher.profiles?.full_name || "N/A"}
                    </TableCell>
                    <TableCell>{teacher.profiles?.email || "-"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {teacher.teacher_subjects && teacher.teacher_subjects.length > 0 ? (
                          teacher.teacher_subjects.slice(0, 2).map((ts) => (
                            <Badge key={ts.id} variant="outline" className="text-xs">
                              {ts.subject?.code || ts.subject?.name || "Unknown"}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground text-sm">None</span>
                        )}
                        {teacher.teacher_subjects && teacher.teacher_subjects.length > 2 && (
                          <Badge variant="outline" className="text-xs">
                            +{teacher.teacher_subjects.length - 2}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {teacher.assigned_classes && teacher.assigned_classes.length > 0 ? (
                          teacher.assigned_classes.slice(0, 2).map((cls) => (
                            <Badge 
                              key={cls.id} 
                              variant={cls.is_primary ? "default" : "secondary"} 
                              className="text-xs"
                            >
                              {cls.name}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground text-sm">None</span>
                        )}
                        {teacher.assigned_classes && teacher.assigned_classes.length > 2 && (
                          <Badge variant="outline" className="text-xs">
                            +{teacher.assigned_classes.length - 2}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={teacher.status === "active" ? "default" : "secondary"}>
                        {teacher.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(teacher)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(teacher.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </DashboardLayout>
  );
}
