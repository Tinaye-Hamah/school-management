import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Plus, FileText, Edit, Trash2, Loader2, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { generateSchemeBookPDF, downloadPDF } from "@/utils/pdfGenerator";

interface Class {
  id: string;
  name: string;
  grade_level: string;
}

interface SchemeBook {
  id: string;
  class_id: string;
  subject: string;
  week_number: number;
  topic: string;
  objectives: string | null;
  activities: string | null;
  resources: string | null;
  assessment: string | null;
  term: string;
  classes?: { name: string; grade_level?: string };
}

interface SchoolInfo {
  name: string;
  address?: string | null;
  stamp_url?: string | null;
}

export default function TeacherSchemes() {
  const [schemes, setSchemes] = useState<SchemeBook[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingScheme, setEditingScheme] = useState<SchemeBook | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo | null>(null);
  const [userName, setUserName] = useState("Teacher");
  const [teacherId, setTeacherId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    class_id: "",
    subject: "",
    week_number: 1,
    topic: "",
    objectives: "",
    activities: "",
    resources: "",
    assessment: "",
    term: "Term 1",
  });

  const { toast } = useToast();
  const { user, schoolId } = useAuth();

  const fetchData = async () => {
    if (!user || !schoolId) return;
    
    setLoading(true);

    // Fetch school info
    const { data: school } = await supabase
      .from("schools")
      .select("name, address, stamp_url")
      .eq("id", schoolId)
      .single();

    if (school) setSchoolInfo(school);

    // Fetch teacher profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", user.id)
      .single();

    if (profile) setUserName(profile.full_name);

    // First get the teacher record
    const { data: teacherData } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", user.id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (!teacherData) {
      setLoading(false);
      return;
    }

    setTeacherId(teacherData.id);

    // Fetch teacher's classes via class_teachers
    const { data: classTeacherData } = await supabase
      .from("class_teachers")
      .select("class_id")
      .eq("teacher_id", teacherData.id);

    const classIds = classTeacherData?.map(ct => ct.class_id) || [];

    // Also check direct teacher_id assignment
    const { data: directClasses } = await supabase
      .from("classes")
      .select("id, name, grade_level")
      .eq("school_id", schoolId)
      .eq("teacher_id", teacherData.id);

    let assignedClasses: Class[] = [];
    if (classIds.length > 0) {
      const { data } = await supabase
        .from("classes")
        .select("id, name, grade_level")
        .in("id", classIds);
      assignedClasses = data || [];
    }

    // Merge and deduplicate
    const allClasses = [...(directClasses || []), ...assignedClasses];
    const uniqueClasses = allClasses.filter((cls, index, self) =>
      index === self.findIndex(c => c.id === cls.id)
    );

    setClasses(uniqueClasses);

    // Fetch scheme books - use teacherData.id instead of user.id
    const { data: schemesData } = await supabase
      .from("scheme_books")
      .select("*, classes(name, grade_level)")
      .eq("teacher_id", teacherData.id)
      .order("week_number");

    setSchemes(schemesData || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [user, schoolId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !schoolId || !teacherId) return;
    
    setIsSubmitting(true);

    try {
      if (editingScheme) {
        const { error } = await supabase
          .from("scheme_books")
          .update(formData)
          .eq("id", editingScheme.id);

        if (error) throw error;
        toast({ title: "Scheme updated successfully" });
      } else {
        const { error } = await supabase.from("scheme_books").insert({
          ...formData,
          school_id: schoolId,
          teacher_id: teacherId,
        });

        if (error) throw error;
        toast({ title: "Scheme added successfully" });
      }

      setIsDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this scheme entry?")) return;

    const { error } = await supabase.from("scheme_books").delete().eq("id", id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Deleted" });
      fetchData();
    }
  };

  const handleEdit = (scheme: SchemeBook) => {
    setEditingScheme(scheme);
    setFormData({
      class_id: scheme.class_id,
      subject: scheme.subject,
      week_number: scheme.week_number,
      topic: scheme.topic,
      objectives: scheme.objectives || "",
      activities: scheme.activities || "",
      resources: scheme.resources || "",
      assessment: scheme.assessment || "",
      term: scheme.term,
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      class_id: "",
      subject: "",
      week_number: 1,
      topic: "",
      objectives: "",
      activities: "",
      resources: "",
      assessment: "",
      term: "Term 1",
    });
    setEditingScheme(null);
  };

  const handleDownloadPDF = async () => {
    if (!schoolInfo || schemes.length === 0) {
      toast({
        title: "No schemes to download",
        description: "Add scheme entries first.",
        variant: "destructive",
      });
      return;
    }

    setDownloading(true);

    try {
      const schemeData = schemes.map((s) => ({
        week_number: s.week_number,
        term: s.term,
        subject: s.subject,
        topic: s.topic,
        objectives: s.objectives,
        activities: s.activities,
        resources: s.resources,
        assessment: s.assessment,
        notes: (s as any).notes || null,
        class_name: s.classes?.name,
      }));

      const blob = await generateSchemeBookPDF(
        schoolInfo,
        { name: userName },
        schemeData
      );

      downloadPDF(blob, `scheme-book-${new Date().toISOString().split("T")[0]}.pdf`);
      toast({ title: "PDF downloaded successfully!" });
    } catch (error: any) {
      toast({
        title: "Error generating PDF",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <DashboardLayout role="teacher" userName={userName} schoolName={schoolInfo?.name}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Scheme Books</h1>
            <p className="text-muted-foreground mt-1">
              Plan and organize your weekly teaching schemes.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleDownloadPDF}
              disabled={downloading || schemes.length === 0}
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-2" />
              )}
              Download PDF
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Entry
                </Button>
              </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>
                    {editingScheme ? "Edit Scheme Entry" : "New Scheme Entry"}
                  </DialogTitle>
                  <DialogDescription>
                    Plan your weekly teaching activities.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Class *</Label>
                      <Select
                        value={formData.class_id}
                        onValueChange={(v) => setFormData({ ...formData, class_id: v })}
                      >
                        <SelectTrigger>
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
                    </div>
                    <div className="grid gap-2">
                      <Label>Subject *</Label>
                      <Input
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        placeholder="e.g., Mathematics"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Week Number *</Label>
                      <Input
                        type="number"
                        min={1}
                        max={52}
                        value={formData.week_number}
                        onChange={(e) => setFormData({ ...formData, week_number: parseInt(e.target.value) })}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Term</Label>
                      <Select
                        value={formData.term}
                        onValueChange={(v) => setFormData({ ...formData, term: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Term 1">Term 1</SelectItem>
                          <SelectItem value="Term 2">Term 2</SelectItem>
                          <SelectItem value="Term 3">Term 3</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label>Topic *</Label>
                    <Input
                      value={formData.topic}
                      onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                      placeholder="Topic or chapter to cover"
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Learning Objectives</Label>
                    <Textarea
                      value={formData.objectives}
                      onChange={(e) => setFormData({ ...formData, objectives: e.target.value })}
                      placeholder="What students should learn..."
                      rows={2}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Activities</Label>
                    <Textarea
                      value={formData.activities}
                      onChange={(e) => setFormData({ ...formData, activities: e.target.value })}
                      placeholder="Teaching activities and methods..."
                      rows={2}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Resources</Label>
                    <Input
                      value={formData.resources}
                      onChange={(e) => setFormData({ ...formData, resources: e.target.value })}
                      placeholder="Books, materials, equipment needed"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Assessment</Label>
                    <Input
                      value={formData.assessment}
                      onChange={(e) => setFormData({ ...formData, assessment: e.target.value })}
                      placeholder="How will you assess learning?"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isSubmitting || !formData.class_id}>
                    {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {editingScheme ? "Update" : "Add Entry"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
            </Dialog>
          </div>
        </div>
        <div className="card-elevated">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Week</TableHead>
                <TableHead>Term</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Topic</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : schemes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No scheme entries yet</p>
                  </TableCell>
                </TableRow>
              ) : (
                schemes.map((scheme) => (
                  <TableRow key={scheme.id}>
                    <TableCell className="font-medium">Week {scheme.week_number}</TableCell>
                    <TableCell>{scheme.term}</TableCell>
                    <TableCell>{scheme.classes?.name}</TableCell>
                    <TableCell>{scheme.subject}</TableCell>
                    <TableCell className="max-w-xs truncate">{scheme.topic}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(scheme)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(scheme.id)}>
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
