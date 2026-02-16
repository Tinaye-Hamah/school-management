import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Loader2, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ALL_GRADE_LEVELS, RESOURCE_CATEGORIES } from "@/hooks/useLibrary";

interface Props {
  schoolId: string;
  userId: string;
  curricula: string[];
  subjects: string[];
  onUploaded: () => void;
}

export function LibraryUploadDialog({ schoolId, userId, curricula, subjects, onUploaded }: Props) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "", description: "", resource_type: "document", external_url: "",
    subject: "", topic: "", author: "", term: "", category: "Textbook",
  });
  const [selectedCurricula, setSelectedCurricula] = useState<string[]>([]);
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState("");
  const [isGeneral, setIsGeneral] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const addKeyword = () => {
    if (keywordInput.trim() && !keywords.includes(keywordInput.trim())) {
      setKeywords([...keywords, keywordInput.trim()]);
      setKeywordInput("");
    }
  };

  const toggleCurriculum = (c: string) => {
    setSelectedCurricula((prev) => prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]);
  };

  const toggleGrade = (g: string) => {
    setSelectedGrades((prev) => prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !userId) return;
    setSubmitting(true);

    try {
      let fileUrl = null, fileSize = null, mimeType = null;

      if (file && form.resource_type !== "link") {
        const ext = file.name.split(".").pop();
        const path = `${userId}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("library").upload(path, file);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("library").getPublicUrl(path);
        fileUrl = urlData.publicUrl;
        fileSize = file.size;
        mimeType = file.type;
      }

      const { error } = await supabase.from("library_resources").insert({
        school_id: schoolId,
        uploaded_by: userId,
        title: form.title,
        description: form.description || null,
        resource_type: form.resource_type,
        file_url: fileUrl,
        external_url: form.resource_type === "link" ? form.external_url : null,
        subject: form.subject || null,
        grade_level: selectedGrades[0] || null,
        grade_levels: selectedGrades,
        curricula: isGeneral ? [] : selectedCurricula,
        category: form.category || null,
        topic: form.topic || null,
        keywords,
        term: form.term || null,
        is_general: isGeneral,
        author: form.author || null,
        file_size: fileSize,
        mime_type: mimeType,
      } as any);

      if (error) throw error;

      toast({ title: "Resource uploaded successfully" });
      setOpen(false);
      resetForm();
      onUploaded();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm({ title: "", description: "", resource_type: "document", external_url: "", subject: "", topic: "", author: "", term: "", category: "Textbook" });
    setSelectedCurricula([]);
    setSelectedGrades([]);
    setKeywords([]);
    setIsGeneral(false);
    setFile(null);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4 mr-2" /> Upload Resource</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Upload Library Resource</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {/* Title & Description */}
            <div className="grid gap-2">
              <Label>Title *</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
            </div>

            {/* Type & Category */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Resource Type</Label>
                <Select value={form.resource_type} onValueChange={(v) => setForm({ ...form, resource_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="document">Document (PDF/ePub)</SelectItem>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="audio">Audio</SelectItem>
                    <SelectItem value="link">External Link</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {RESOURCE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* General Resource Toggle */}
            <div className="flex items-center gap-2">
              <Checkbox id="general" checked={isGeneral} onCheckedChange={(c) => setIsGeneral(!!c)} />
              <Label htmlFor="general" className="text-sm">Mark as General Resource (not tied to a specific curriculum)</Label>
            </div>

            {/* Curriculum Selection */}
            {!isGeneral && (
              <div className="grid gap-2">
                <Label>Curriculum(s) *</Label>
                <div className="flex flex-wrap gap-2">
                  {curricula.map((c) => (
                    <Badge
                      key={c}
                      variant={selectedCurricula.includes(c) ? "default" : "outline"}
                      className="cursor-pointer select-none"
                      onClick={() => toggleCurriculum(c)}
                    >
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Grade Levels */}
            <div className="grid gap-2">
              <Label>Grade Level(s)</Label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_GRADE_LEVELS.map((g) => (
                  <Badge
                    key={g}
                    variant={selectedGrades.includes(g) ? "default" : "outline"}
                    className="cursor-pointer select-none text-[11px]"
                    onClick={() => toggleGrade(g)}
                  >
                    {g}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Subject, Topic, Author, Term */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Subject</Label>
                <Select value={form.subject} onValueChange={(v) => setForm({ ...form, subject: v })}>
                  <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Topic</Label>
                <Input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="e.g. Fractions" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Author</Label>
                <Input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="e.g. Ministry of Education" />
              </div>
              <div className="grid gap-2">
                <Label>Term / Unit</Label>
                <Select value={form.term} onValueChange={(v) => setForm({ ...form, term: v })}>
                  <SelectTrigger><SelectValue placeholder="Select term" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Term 1">Term 1</SelectItem>
                    <SelectItem value="Term 2">Term 2</SelectItem>
                    <SelectItem value="Term 3">Term 3</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Keywords */}
            <div className="grid gap-2">
              <Label>Keywords</Label>
              <div className="flex gap-2">
                <Input
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  placeholder="Add keyword..."
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addKeyword())}
                />
                <Button type="button" variant="outline" size="sm" onClick={addKeyword}>Add</Button>
              </div>
              {keywords.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {keywords.map((k) => (
                    <Badge key={k} variant="secondary" className="text-xs">
                      {k} <X className="h-2.5 w-2.5 ml-1 cursor-pointer" onClick={() => setKeywords(keywords.filter((x) => x !== k))} />
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* File or URL */}
            {form.resource_type === "link" ? (
              <div className="grid gap-2">
                <Label>URL *</Label>
                <Input type="url" value={form.external_url} onChange={(e) => setForm({ ...form, external_url: e.target.value })} required placeholder="https://..." />
              </div>
            ) : (
              <div className="grid gap-2">
                <Label>File *</Label>
                <Input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} required />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Upload Resource
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
