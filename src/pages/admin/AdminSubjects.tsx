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
import { Plus, Search, BookText, Edit, Trash2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Subject {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  grade_levels: string[] | null;
}

type SchoolLevel = "primary" | "secondary" | "combined";

const PRIMARY_GRADES = ["ECD A", "ECD B", "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6", "Grade 7"];
const SECONDARY_GRADES = ["Form 1", "Form 2", "Form 3", "Form 4", "Form 5", "Form 6"];

export default function AdminSubjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel>("combined");

  const [formData, setFormData] = useState({
    name: "",
    code: "",
    description: "",
    grade_levels: [] as string[],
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

  const fetchSubjects = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    const { data, error } = await supabase
      .from("subjects")
      .select("*")
      .eq("school_id", schoolId)
      .order("name");

    if (error) {
      console.error("Error:", error);
    } else {
      setSubjects(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSchoolLevel();
    fetchSubjects();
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
      if (editingSubject) {
        const { error } = await supabase
          .from("subjects")
          .update({
            name: formData.name,
            code: formData.code || null,
            description: formData.description || null,
            grade_levels: formData.grade_levels,
          })
          .eq("id", editingSubject.id);

        if (error) throw error;
        toast({ title: "Subject updated successfully" });
      } else {
        // When creating, leave code null/empty to trigger auto-generation
        const { error } = await supabase.from("subjects").insert({
          school_id: schoolId,
          name: formData.name,
          code: formData.code || null, // Will be auto-generated if null/empty
          description: formData.description || null,
          grade_levels: formData.grade_levels,
        });

        if (error) throw error;
        toast({ title: "Subject created successfully" });
      }

      setIsDialogOpen(false);
      resetForm();
      fetchSubjects();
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
    if (!confirm("Are you sure you want to delete this subject?")) return;

    const { error } = await supabase.from("subjects").delete().eq("id", id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Subject deleted" });
      fetchSubjects();
    }
  };

  const handleEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setFormData({
      name: subject.name,
      code: subject.code || "",
      description: subject.description || "",
      grade_levels: subject.grade_levels || [],
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      code: "",
      description: "",
      grade_levels: [],
    });
    setEditingSubject(null);
  };

  const toggleGradeLevel = (grade: string) => {
    setFormData(prev => ({
      ...prev,
      grade_levels: prev.grade_levels.includes(grade)
        ? prev.grade_levels.filter(g => g !== grade)
        : [...prev.grade_levels, grade]
    }));
  };

  const filteredSubjects = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.code && s.code.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Subjects</h1>
            <p className="text-muted-foreground mt-1">
              Manage subjects taught at your school. Codes are auto-generated.
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Subject
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>
                    {editingSubject ? "Edit Subject" : "Add New Subject"}
                  </DialogTitle>
                  <DialogDescription>
                    {editingSubject 
                      ? "Update the subject details below."
                      : "Subject codes are auto-generated based on the name."}
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Subject Name *</Label>
                      <Input
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g., Mathematics"
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Code {editingSubject ? "" : "(Auto-generated)"}</Label>
                      <Input
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        placeholder={editingSubject ? "e.g., MATH" : "Leave empty for auto"}
                        disabled={!editingSubject}
                        className={!editingSubject ? "bg-muted" : ""}
                      />
                      {!editingSubject && (
                        <p className="text-xs text-muted-foreground">
                          Generated from subject name
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label>Description</Label>
                    <Input
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Brief description of the subject"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Applicable Grade Levels</Label>
                    <p className="text-xs text-muted-foreground">
                      {schoolLevel === "primary" && "Showing primary levels only"}
                      {schoolLevel === "secondary" && "Showing secondary levels only"}
                      {schoolLevel === "combined" && "Showing all levels"}
                    </p>
                    <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 border rounded-md">
                      {getGradeOptions().map((grade) => (
                        <div key={grade} className="flex items-center space-x-2">
                          <Checkbox
                            id={grade}
                            checked={formData.grade_levels.includes(grade)}
                            onCheckedChange={() => toggleGradeLevel(grade)}
                          />
                          <label htmlFor={grade} className="text-sm cursor-pointer">
                            {grade}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {editingSubject ? "Update" : "Create Subject"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search subjects..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="card-elevated">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Grade Levels</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filteredSubjects.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <BookText className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No subjects found</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredSubjects.map((subject) => (
                  <TableRow key={subject.id}>
                    <TableCell className="font-medium">{subject.name}</TableCell>
                    <TableCell className="font-mono text-sm">{subject.code || "-"}</TableCell>
                    <TableCell className="max-w-xs truncate">{subject.description || "-"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {subject.grade_levels && subject.grade_levels.length > 0 ? (
                          subject.grade_levels.slice(0, 3).map((grade) => (
                            <Badge key={grade} variant="secondary" className="text-xs">
                              {grade}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground text-sm">All</span>
                        )}
                        {subject.grade_levels && subject.grade_levels.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{subject.grade_levels.length - 3}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(subject)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(subject.id)}>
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
