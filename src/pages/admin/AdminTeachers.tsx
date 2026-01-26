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
import { Plus, Search, GraduationCap, Edit, Trash2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Teacher {
  id: string;
  user_id: string;
  employee_number: string | null;
  subject_specialization: string | null;
  qualification: string | null;
  status: string;
  profiles?: { full_name: string; email: string; phone: string | null } | null;
}

export default function AdminTeachers() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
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
  });

  const { toast } = useToast();
  const { schoolId } = useAuth();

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

    // Fetch profiles for each teacher
    if (teachersData && teachersData.length > 0) {
      const userIds = teachersData.map(t => t.user_id);
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id, full_name, email, phone")
        .in("user_id", userIds);

      if (profilesError) {
        console.error("Error fetching profiles:", profilesError);
      }

      // Map profiles to teachers
      const teachersWithProfiles = teachersData.map(teacher => ({
        ...teacher,
        profiles: profilesData?.find(p => p.user_id === teacher.user_id) || null
      }));

      setTeachers(teachersWithProfiles as Teacher[]);
    } else {
      setTeachers([]);
    }
    
    setLoading(false);
  };

  useEffect(() => {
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
        toast({ title: "Teacher updated successfully" });
      } else {
        // For new teachers, we create a signup invitation
        // In a real app, you'd send an email invite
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
    });
    setEditingTeacher(null);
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
              Manage teaching staff and their assignments.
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
            <DialogContent>
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>
                    {editingTeacher ? "Edit Teacher" : "Add Teacher"}
                  </DialogTitle>
                  <DialogDescription>
                    {editingTeacher
                      ? "Update teacher information."
                      : "Teachers need to sign up first, then you can update their details here."}
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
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
                      placeholder="e.g., EMP-001"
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
                <TableHead>Subject</TableHead>
                <TableHead>Qualification</TableHead>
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
                    <TableCell>{teacher.subject_specialization || "-"}</TableCell>
                    <TableCell>{teacher.qualification || "-"}</TableCell>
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
