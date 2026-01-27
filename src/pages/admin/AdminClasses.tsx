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
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Search, BookOpen, Edit, Trash2, Loader2, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Teacher {
  id: string;
  user_id: string;
  employee_number: string | null;
  profiles?: { full_name: string } | null;
}

interface ClassTeacher {
  id: string;
  teacher_id: string;
  is_primary: boolean;
  teacher?: Teacher;
}

interface Class {
  id: string;
  name: string;
  grade_level: string;
  section: string | null;
  academic_year: string;
  capacity: number;
  teacher_id: string | null;
  class_teachers?: ClassTeacher[];
  student_count?: number;
}

type SchoolLevel = "primary" | "secondary" | "combined";

const PRIMARY_GRADES = ["ECD A", "ECD B", "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6", "Grade 7"];
const SECONDARY_GRADES = ["Form 1", "Form 2", "Form 3", "Form 4", "Form 5", "Form 6"];

export default function AdminClasses() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel>("combined");

  const [formData, setFormData] = useState({
    name: "",
    grade_level: "",
    section: "",
    academic_year: new Date().getFullYear().toString(),
    capacity: 40,
    selected_teachers: [] as string[],
    primary_teacher_id: "",
  });

  const { toast } = useToast();
  const { schoolId } = useAuth();

  const fetchSchoolLevel = async () => {
    if (!schoolId) return;
    
    const { data, error } = await supabase
      .from("schools")
      .select("level")
      .eq("id", schoolId)
      .single();

    if (!error && data) {
      setSchoolLevel(data.level as SchoolLevel);
    }
  };

  const fetchTeachers = async () => {
    if (!schoolId) return;
    
    const { data: teachersData, error } = await supabase
      .from("teachers")
      .select("id, user_id, employee_number")
      .eq("school_id", schoolId)
      .eq("status", "active");

    if (error) {
      console.error("Error fetching teachers:", error);
      return;
    }

    if (teachersData && teachersData.length > 0) {
      const userIds = teachersData.map(t => t.user_id);
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", userIds);

      const teachersWithProfiles = teachersData.map(teacher => ({
        ...teacher,
        profiles: profilesData?.find(p => p.user_id === teacher.user_id) || null
      }));

      setTeachers(teachersWithProfiles);
    }
  };

  const fetchClasses = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .eq("school_id", schoolId)
      .order("grade_level");

    if (error) {
      console.error("Error:", error);
      setClasses([]);
      setLoading(false);
      return;
    }

    // Fetch class teachers and student counts
    const classesWithDetails = await Promise.all(
      (data || []).map(async (cls) => {
        // Get class teachers
        const { data: classTeachers } = await supabase
          .from("class_teachers")
          .select("id, teacher_id, is_primary")
          .eq("class_id", cls.id);

        // Get teacher details for class teachers
        let teachersWithProfiles: ClassTeacher[] = [];
        if (classTeachers && classTeachers.length > 0) {
          const teacherIds = classTeachers.map(ct => ct.teacher_id);
          const { data: teacherDetails } = await supabase
            .from("teachers")
            .select("id, user_id, employee_number")
            .in("id", teacherIds);

          if (teacherDetails) {
            const userIds = teacherDetails.map(t => t.user_id);
            const { data: profiles } = await supabase
              .from("profiles")
              .select("user_id, full_name")
              .in("user_id", userIds);

            teachersWithProfiles = classTeachers.map(ct => ({
              ...ct,
              teacher: {
                ...teacherDetails.find(t => t.id === ct.teacher_id)!,
                profiles: profiles?.find(p => 
                  p.user_id === teacherDetails.find(t => t.id === ct.teacher_id)?.user_id
                ) || null
              }
            }));
          }
        }

        // Get student count
        const { count } = await supabase
          .from("students")
          .select("*", { count: "exact", head: true })
          .eq("class_id", cls.id);

        return {
          ...cls,
          class_teachers: teachersWithProfiles,
          student_count: count || 0
        };
      })
    );

    setClasses(classesWithDetails);
    setLoading(false);
  };

  useEffect(() => {
    fetchSchoolLevel();
    fetchTeachers();
    fetchClasses();
  }, [schoolId]);

  const getGradeOptions = () => {
    switch (schoolLevel) {
      case "primary":
        return PRIMARY_GRADES;
      case "secondary":
        return SECONDARY_GRADES;
      case "combined":
      default:
        return [...PRIMARY_GRADES, ...SECONDARY_GRADES];
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    
    setIsSubmitting(true);

    try {
      let classId: string;

      if (editingClass) {
        const { error } = await supabase
          .from("classes")
          .update({
            name: formData.name,
            grade_level: formData.grade_level,
            section: formData.section || null,
            academic_year: formData.academic_year,
            capacity: formData.capacity,
          })
          .eq("id", editingClass.id);

        if (error) throw error;
        classId = editingClass.id;

        // Remove existing class teachers
        await supabase
          .from("class_teachers")
          .delete()
          .eq("class_id", classId);

        toast({ title: "Class updated successfully" });
      } else {
        const { data, error } = await supabase
          .from("classes")
          .insert({
            name: formData.name,
            grade_level: formData.grade_level,
            section: formData.section || null,
            academic_year: formData.academic_year,
            capacity: formData.capacity,
            school_id: schoolId,
          })
          .select()
          .single();

        if (error) throw error;
        classId = data.id;
        toast({ title: "Class created successfully" });
      }

      // Add selected teachers to class
      if (formData.selected_teachers.length > 0) {
        const classTeachersToInsert = formData.selected_teachers.map(teacherId => ({
          class_id: classId,
          teacher_id: teacherId,
          is_primary: teacherId === formData.primary_teacher_id,
        }));

        const { error: ctError } = await supabase
          .from("class_teachers")
          .insert(classTeachersToInsert);

        if (ctError) {
          console.error("Error adding class teachers:", ctError);
        }
      }

      setIsDialogOpen(false);
      resetForm();
      fetchClasses();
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
    if (!confirm("Are you sure? This will affect students in this class.")) return;

    const { error } = await supabase.from("classes").delete().eq("id", id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Class deleted" });
      fetchClasses();
    }
  };

  const handleEdit = (cls: Class) => {
    setEditingClass(cls);
    const assignedTeacherIds = cls.class_teachers?.map(ct => ct.teacher_id) || [];
    const primaryTeacher = cls.class_teachers?.find(ct => ct.is_primary);
    
    setFormData({
      name: cls.name,
      grade_level: cls.grade_level,
      section: cls.section || "",
      academic_year: cls.academic_year,
      capacity: cls.capacity,
      selected_teachers: assignedTeacherIds,
      primary_teacher_id: primaryTeacher?.teacher_id || assignedTeacherIds[0] || "",
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      grade_level: "",
      section: "",
      academic_year: new Date().getFullYear().toString(),
      capacity: 40,
      selected_teachers: [],
      primary_teacher_id: "",
    });
    setEditingClass(null);
  };

  const toggleTeacher = (teacherId: string) => {
    setFormData(prev => {
      const isSelected = prev.selected_teachers.includes(teacherId);
      const newSelected = isSelected
        ? prev.selected_teachers.filter(id => id !== teacherId)
        : [...prev.selected_teachers, teacherId];
      
      // Update primary teacher if needed
      let newPrimaryId = prev.primary_teacher_id;
      if (isSelected && prev.primary_teacher_id === teacherId) {
        newPrimaryId = newSelected[0] || "";
      } else if (!isSelected && !prev.primary_teacher_id && newSelected.length === 1) {
        newPrimaryId = teacherId;
      }
      
      return {
        ...prev,
        selected_teachers: newSelected,
        primary_teacher_id: newPrimaryId,
      };
    });
  };

  const filteredClasses = classes.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.grade_level.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Classes</h1>
            <p className="text-muted-foreground mt-1">
              Manage class structure and teacher assignments.
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Class
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>
                    {editingClass ? "Edit Class" : "Add New Class"}
                  </DialogTitle>
                  <DialogDescription>
                    Configure the class details and assign teachers.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
                  <div className="grid gap-2">
                    <Label>Class Name *</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g., Grade 7A"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Grade Level *</Label>
                      <Select
                        value={formData.grade_level}
                        onValueChange={(v) => setFormData({ ...formData, grade_level: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {getGradeOptions().map((g) => (
                            <SelectItem key={g} value={g}>{g}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Section</Label>
                      <Input
                        value={formData.section}
                        onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                        placeholder="e.g., A, B, C"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Academic Year</Label>
                      <Input
                        value={formData.academic_year}
                        onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Capacity</Label>
                      <Input
                        type="number"
                        value={formData.capacity}
                        onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) })}
                      />
                    </div>
                  </div>

                  {/* Teacher Assignment Section */}
                  <div className="grid gap-2">
                    <Label>Assign Teachers</Label>
                    <p className="text-xs text-muted-foreground">
                      Select one or more teachers for this class. Mark one as primary.
                    </p>
                    <div className="max-h-40 overflow-y-auto border rounded-md p-2 space-y-2">
                      {teachers.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-2">
                          No teachers available
                        </p>
                      ) : (
                        teachers.map((teacher) => (
                          <div key={teacher.id} className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id={`teacher-${teacher.id}`}
                                checked={formData.selected_teachers.includes(teacher.id)}
                                onCheckedChange={() => toggleTeacher(teacher.id)}
                              />
                              <label htmlFor={`teacher-${teacher.id}`} className="text-sm cursor-pointer">
                                {teacher.profiles?.full_name || "Unknown"} 
                                <span className="text-muted-foreground ml-1">
                                  ({teacher.employee_number || "No ID"})
                                </span>
                              </label>
                            </div>
                            {formData.selected_teachers.includes(teacher.id) && (
                              <Button
                                type="button"
                                variant={formData.primary_teacher_id === teacher.id ? "default" : "outline"}
                                size="sm"
                                className="h-6 text-xs"
                                onClick={() => setFormData({ ...formData, primary_teacher_id: teacher.id })}
                              >
                                {formData.primary_teacher_id === teacher.id ? "Primary" : "Set Primary"}
                              </Button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {editingClass ? "Update" : "Create Class"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search classes..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="card-elevated">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Class Name</TableHead>
                <TableHead>Grade Level</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Teachers</TableHead>
                <TableHead>Students</TableHead>
                <TableHead>Year</TableHead>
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
              ) : filteredClasses.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No classes found</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredClasses.map((cls) => (
                  <TableRow key={cls.id}>
                    <TableCell className="font-medium">{cls.name}</TableCell>
                    <TableCell>{cls.grade_level}</TableCell>
                    <TableCell>{cls.section || "-"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {cls.class_teachers && cls.class_teachers.length > 0 ? (
                          cls.class_teachers.map((ct) => (
                            <Badge 
                              key={ct.id} 
                              variant={ct.is_primary ? "default" : "secondary"}
                              className="text-xs"
                            >
                              {ct.teacher?.profiles?.full_name || "Unknown"}
                              {ct.is_primary && " ★"}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground text-sm">Not assigned</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span>{cls.student_count || 0}</span>
                      </div>
                    </TableCell>
                    <TableCell>{cls.academic_year}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(cls)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(cls.id)}>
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
