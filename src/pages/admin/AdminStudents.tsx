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
import { Plus, Search, Users, Edit, Trash2, Loader2, Upload, FileDown, Key, Copy, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { BulkStudentUpload } from "@/components/admin/BulkStudentUpload";
import { generateBeamScholarshipPayment } from "@/utils/beamScholarshipPayments";

interface Student {
  id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: string | null;
  parent_name: string | null;
  parent_phone: string | null;
  class_id: string | null;
  status: string;
  is_beam: boolean;
  is_scholarship: boolean;
  scholarship_percentage: number;
  balance: number;
  classes?: { name: string } | null;
}

interface ClassOption {
  id: string;
  name: string;
  grade_level: string;
}

export default function AdminStudents() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [accessCodeDialog, setAccessCodeDialog] = useState<{ open: boolean; student: Student | null; code: string | null; loading: boolean }>({
    open: false, student: null, code: null, loading: false,
  });
  const [showCode, setShowCode] = useState(false);

  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    date_of_birth: "",
    gender: "",
    parent_name: "",
    parent_phone: "",
    parent_email: "",
    class_id: "",
    address: "",
    is_beam: false,
    is_scholarship: false,
    scholarship_percentage: 0,
  });

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const fetchData = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    
    const { data: studentsData, error } = await supabase
      .from("students")
      .select("*, classes!students_class_id_fkey(name)")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error:", error);
    } else {
      setStudents((studentsData || []) as unknown as Student[]);
    }

    const { data: classesData } = await supabase
      .from("classes")
      .select("id, name, grade_level")
      .eq("school_id", schoolId)
      .order("grade_level");

    setClasses(classesData || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [schoolId]);

  const generateStudentNumber = async () => {
    const year = new Date().getFullYear().toString().slice(-2);
    const count = students.length + 1;
    return `STU-${year}-${count.toString().padStart(4, "0")}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    
    setIsSubmitting(true);

    try {
      if (editingStudent) {
        // Check if BEAM/scholarship status changed
        const wasBeamOrScholarship = editingStudent.is_beam || editingStudent.is_scholarship;
        const isNowBeamOrScholarship = formData.is_beam || formData.is_scholarship;
        
        const { error } = await supabase
          .from("students")
          .update({
            first_name: formData.first_name,
            last_name: formData.last_name,
            date_of_birth: formData.date_of_birth || null,
            gender: formData.gender || null,
            parent_name: formData.parent_name || null,
            parent_phone: formData.parent_phone || null,
            parent_email: formData.parent_email || null,
            class_id: formData.class_id || null,
            address: formData.address || null,
            is_beam: formData.is_beam,
            is_scholarship: formData.is_scholarship,
            scholarship_percentage: formData.is_scholarship ? formData.scholarship_percentage : 0,
          })
          .eq("id", editingStudent.id);

        if (error) throw error;

        // Auto-generate payment if student is now BEAM/scholarship and wasn't before
        if (!wasBeamOrScholarship && isNowBeamOrScholarship) {
          const paymentResult = await generateBeamScholarshipPayment(
            {
              id: editingStudent.id,
              school_id: schoolId,
              first_name: formData.first_name,
              last_name: formData.last_name,
              is_beam: formData.is_beam,
              is_scholarship: formData.is_scholarship,
              scholarship_percentage: formData.scholarship_percentage,
            },
            user.id
          );
          
          if (paymentResult.success) {
            toast({ 
              title: "Student updated successfully",
              description: `${formData.is_beam ? "BEAM" : "Scholarship"} payment auto-generated.`
            });
          } else {
            toast({ title: "Student updated successfully" });
          }
        } else {
          toast({ title: "Student updated successfully" });
        }
      } else {
        const studentNumber = await generateStudentNumber();
        const { data: newStudent, error } = await supabase.from("students").insert({
          school_id: schoolId,
          student_number: studentNumber,
          first_name: formData.first_name,
          last_name: formData.last_name,
          date_of_birth: formData.date_of_birth || null,
          gender: formData.gender || null,
          parent_name: formData.parent_name || null,
          parent_phone: formData.parent_phone || null,
          parent_email: formData.parent_email || null,
          class_id: formData.class_id || null,
          address: formData.address || null,
          is_beam: formData.is_beam,
          is_scholarship: formData.is_scholarship,
          scholarship_percentage: formData.is_scholarship ? formData.scholarship_percentage : 0,
        }).select().single();

        if (error) throw error;

        // Auto-generate payment for BEAM/scholarship students
        if (newStudent && (formData.is_beam || formData.is_scholarship)) {
          const paymentResult = await generateBeamScholarshipPayment(
            {
              id: newStudent.id,
              school_id: schoolId,
              first_name: formData.first_name,
              last_name: formData.last_name,
              is_beam: formData.is_beam,
              is_scholarship: formData.is_scholarship,
              scholarship_percentage: formData.scholarship_percentage,
            },
            user.id
          );
          
          if (paymentResult.success) {
            toast({ 
              title: "Student added successfully",
              description: `${formData.is_beam ? "BEAM" : "Scholarship"} payment auto-generated.`
            });
          } else {
            toast({ title: "Student added successfully" });
          }
        } else {
          toast({ title: "Student added successfully" });
        }
      }

      setIsDialogOpen(false);
      resetForm();
      fetchData();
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
    if (!confirm("Are you sure you want to delete this student?")) return;

    const { error } = await supabase.from("students").delete().eq("id", id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Student deleted" });
      fetchData();
    }
  };

  const handleEdit = (student: Student) => {
    setEditingStudent(student);
    setFormData({
      first_name: student.first_name,
      last_name: student.last_name,
      date_of_birth: student.date_of_birth || "",
      gender: student.gender || "",
      parent_name: student.parent_name || "",
      parent_phone: student.parent_phone || "",
      parent_email: "",
      class_id: student.class_id || "",
      address: "",
      is_beam: student.is_beam || false,
      is_scholarship: student.is_scholarship || false,
      scholarship_percentage: student.scholarship_percentage || 0,
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      first_name: "",
      last_name: "",
      date_of_birth: "",
      gender: "",
      parent_name: "",
      parent_phone: "",
      parent_email: "",
      class_id: "",
      address: "",
      is_beam: false,
      is_scholarship: false,
      scholarship_percentage: 0,
    });
    setEditingStudent(null);
  };

  const generateAccessCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  };

  const handleAccessCode = async (student: Student) => {
    setAccessCodeDialog({ open: true, student, code: null, loading: true });
    setShowCode(false);

    // Check if access code already exists
    const { data: existing } = await supabase
      .from("student_access")
      .select("access_code")
      .eq("student_id", student.id)
      .maybeSingle();

    if (existing) {
      setAccessCodeDialog(prev => ({ ...prev, code: existing.access_code, loading: false }));
    } else {
      setAccessCodeDialog(prev => ({ ...prev, code: null, loading: false }));
    }
  };

  const handleGenerateNewCode = async () => {
    if (!accessCodeDialog.student || !schoolId) return;
    setAccessCodeDialog(prev => ({ ...prev, loading: true }));

    const code = generateAccessCode();
    const studentId = accessCodeDialog.student.id;

    // Upsert: delete old then insert new
    await supabase.from("student_access").delete().eq("student_id", studentId);
    const { error } = await supabase.from("student_access").insert({
      student_id: studentId,
      school_id: schoolId,
      access_code: code,
    });

    if (error) {
      toast({ title: "Error generating access code", description: error.message, variant: "destructive" });
      setAccessCodeDialog(prev => ({ ...prev, loading: false }));
    } else {
      setAccessCodeDialog(prev => ({ ...prev, code, loading: false }));
      setShowCode(true);
      toast({ title: "Access code generated successfully" });
    }
  };

  const filteredStudents = students.filter(
    (s) =>
      s.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.student_number.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const beamCount = students.filter(s => s.is_beam).length;
  const scholarshipCount = students.filter(s => s.is_scholarship).length;

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Students</h1>
            <p className="text-muted-foreground mt-1">
              Manage student enrollment and records.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsBulkUploadOpen(true)}>
              <Upload className="h-4 w-4 mr-2" />
              Bulk Upload
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Student
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <form onSubmit={handleSubmit}>
                  <DialogHeader>
                    <DialogTitle>
                      {editingStudent ? "Edit Student" : "Add New Student"}
                    </DialogTitle>
                    <DialogDescription>
                      Enter the student's information below.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>First Name *</Label>
                        <Input
                          value={formData.first_name}
                          onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Last Name *</Label>
                        <Input
                          value={formData.last_name}
                          onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Date of Birth</Label>
                        <Input
                          type="date"
                          value={formData.date_of_birth}
                          onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Gender</Label>
                        <Select
                          value={formData.gender}
                          onValueChange={(v) => setFormData({ ...formData, gender: v })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="male">Male</SelectItem>
                            <SelectItem value="female">Female</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label>Class</Label>
                      <Select
                        value={formData.class_id}
                        onValueChange={(v) => setFormData({ ...formData, class_id: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select class" />
                        </SelectTrigger>
                        <SelectContent>
                          {classes.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name} ({c.grade_level})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Parent/Guardian Name</Label>
                      <Input
                        value={formData.parent_name}
                        onChange={(e) => setFormData({ ...formData, parent_name: e.target.value })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Parent Phone</Label>
                        <Input
                          value={formData.parent_phone}
                          onChange={(e) => setFormData({ ...formData, parent_phone: e.target.value })}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Parent Email</Label>
                        <Input
                          type="email"
                          value={formData.parent_email}
                          onChange={(e) => setFormData({ ...formData, parent_email: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* BEAM and Scholarship Section */}
                    <div className="border rounded-lg p-4 space-y-4 bg-muted/50">
                      <h4 className="font-medium">Financial Assistance</h4>
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="is_beam"
                          checked={formData.is_beam}
                          onCheckedChange={(checked) => setFormData({ 
                            ...formData, 
                            is_beam: checked as boolean,
                            is_scholarship: checked ? false : formData.is_scholarship 
                          })}
                        />
                        <Label htmlFor="is_beam" className="cursor-pointer">
                          BEAM Student (100% tuition covered)
                        </Label>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="is_scholarship"
                            checked={formData.is_scholarship}
                            onCheckedChange={(checked) => setFormData({ 
                              ...formData, 
                              is_scholarship: checked as boolean,
                              is_beam: checked ? false : formData.is_beam
                            })}
                          />
                          <Label htmlFor="is_scholarship" className="cursor-pointer">
                            Scholarship Student
                          </Label>
                        </div>
                        {formData.is_scholarship && (
                          <div className="ml-6 grid gap-2">
                            <Label>Scholarship Percentage</Label>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              value={formData.scholarship_percentage}
                              onChange={(e) => setFormData({ 
                                ...formData, 
                                scholarship_percentage: parseInt(e.target.value) || 0 
                              })}
                              placeholder="e.g., 50"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      {editingStudent ? "Update" : "Add Student"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">Total Students</p>
            <p className="text-3xl font-bold font-display">{students.length}</p>
          </div>
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">Active</p>
            <p className="text-3xl font-bold font-display text-green-600">
              {students.filter(s => s.status === "active").length}
            </p>
          </div>
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">BEAM Students</p>
            <p className="text-3xl font-bold font-display text-blue-600">{beamCount}</p>
          </div>
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">Scholarship</p>
            <p className="text-3xl font-bold font-display text-purple-600">{scholarshipCount}</p>
          </div>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search students..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="card-elevated">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student #</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>Parent</TableHead>
                <TableHead>Assistance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filteredStudents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8">
                    <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No students found</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredStudents.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell className="font-mono text-sm">{student.student_number}</TableCell>
                    <TableCell className="font-medium">
                      {student.first_name} {student.last_name}
                    </TableCell>
                    <TableCell>{student.classes?.name || "-"}</TableCell>
                    <TableCell className="capitalize">{student.gender || "-"}</TableCell>
                    <TableCell>{student.parent_name || "-"}</TableCell>
                    <TableCell>
                      {student.is_beam && (
                        <Badge className="bg-blue-600">BEAM</Badge>
                      )}
                      {student.is_scholarship && (
                        <Badge className="bg-purple-600">{student.scholarship_percentage}%</Badge>
                      )}
                      {!student.is_beam && !student.is_scholarship && "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={student.status === "active" ? "default" : "secondary"}>
                        {student.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" title="Access Code" onClick={() => handleAccessCode(student)}>
                          <Key className="h-4 w-4 text-primary" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(student)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(student.id)}>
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

      <BulkStudentUpload
        open={isBulkUploadOpen}
        onOpenChange={setIsBulkUploadOpen}
        classes={classes}
        onSuccess={fetchData}
      />

      {/* Access Code Dialog */}
      <Dialog open={accessCodeDialog.open} onOpenChange={(open) => {
        if (!open) setAccessCodeDialog({ open: false, student: null, code: null, loading: false });
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Student Portal Access Code</DialogTitle>
            <DialogDescription>
              {accessCodeDialog.student && (
                <>Access code for <strong>{accessCodeDialog.student.first_name} {accessCodeDialog.student.last_name}</strong> ({accessCodeDialog.student.student_number})</>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {accessCodeDialog.loading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : accessCodeDialog.code ? (
              <div className="space-y-3">
                <Label>Current Access Code</Label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 rounded-lg border bg-muted px-4 py-3 font-mono text-lg tracking-widest text-center">
                    {showCode ? accessCodeDialog.code : "••••••••"}
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setShowCode(!showCode)}>
                    {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => {
                    navigator.clipboard.writeText(accessCodeDialog.code!);
                    toast({ title: "Access code copied to clipboard" });
                  }}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Students use this code at the Student Portal login page to access their dashboard.
                </p>
              </div>
            ) : (
              <div className="text-center space-y-3 py-4">
                <Key className="h-10 w-10 mx-auto text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No access code has been generated for this student yet.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAccessCodeDialog({ open: false, student: null, code: null, loading: false })}>
              Close
            </Button>
            <Button onClick={handleGenerateNewCode} disabled={accessCodeDialog.loading}>
              {accessCodeDialog.code ? "Regenerate Code" : "Generate Code"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </DashboardLayout>
  );
}
