import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Search, FileText, Video, Music, Link2, Loader2, Upload, ExternalLink, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

const typeIcons: Record<string, any> = { document: FileText, video: Video, audio: Music, link: Link2 };

export default function TeacherLibrary() {
  const { schoolId, user } = useAuth();
  const { toast } = useToast();
  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: "", description: "", resource_type: "document", external_url: "", subject: "", grade_level: "", category: "",
  });
  const [file, setFile] = useState<File | null>(null);

  const fetchResources = async () => {
    if (!schoolId) return;
    setLoading(true);
    const { data } = await supabase
      .from("library_resources")
      .select("*")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });
    setResources(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchResources(); }, [schoolId]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    setIsSubmitting(true);

    try {
      let fileUrl = null, fileSize = null, mimeType = null;

      if (file && formData.resource_type !== "link") {
        const ext = file.name.split(".").pop();
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("library").upload(path, file);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("library").getPublicUrl(path);
        fileUrl = urlData.publicUrl;
        fileSize = file.size;
        mimeType = file.type;
      }

      const { error } = await supabase.from("library_resources").insert({
        school_id: schoolId, uploaded_by: user.id, title: formData.title,
        description: formData.description || null, resource_type: formData.resource_type,
        file_url: fileUrl, external_url: formData.resource_type === "link" ? formData.external_url : null,
        subject: formData.subject || null, grade_level: formData.grade_level || null,
        category: formData.category || null, file_size: fileSize, mime_type: mimeType,
      });
      if (error) throw error;

      toast({ title: "Resource added" });
      setIsDialogOpen(false);
      setFormData({ title: "", description: "", resource_type: "document", external_url: "", subject: "", grade_level: "", category: "" });
      setFile(null);
      fetchResources();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally { setIsSubmitting(false); }
  };

  const filtered = resources.filter(r => {
    const matchSearch = r.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchType = filterType === "all" || r.resource_type === filterType;
    return matchSearch && matchType;
  });

  return (
    <DashboardLayout role="teacher" userName="Teacher">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">E-Library</h1>
            <p className="text-muted-foreground mt-1">Browse and upload learning resources.</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" /> Upload Resource</Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleUpload}>
                <DialogHeader><DialogTitle>Upload Resource</DialogTitle></DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label>Title *</Label>
                    <Input value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} required />
                  </div>
                  <div className="grid gap-2">
                    <Label>Description</Label>
                    <Textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Type</Label>
                      <Select value={formData.resource_type} onValueChange={v => setFormData({ ...formData, resource_type: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="document">Document</SelectItem>
                          <SelectItem value="video">Video</SelectItem>
                          <SelectItem value="audio">Audio</SelectItem>
                          <SelectItem value="link">Link</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Subject</Label>
                      <Input value={formData.subject} onChange={e => setFormData({ ...formData, subject: e.target.value })} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Grade Level</Label>
                      <Input value={formData.grade_level} onChange={e => setFormData({ ...formData, grade_level: e.target.value })} />
                    </div>
                    <div className="grid gap-2">
                      <Label>Category</Label>
                      <Input value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} />
                    </div>
                  </div>
                  {formData.resource_type === "link" ? (
                    <div className="grid gap-2">
                      <Label>URL *</Label>
                      <Input type="url" value={formData.external_url} onChange={e => setFormData({ ...formData, external_url: e.target.value })} required />
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      <Label>File *</Label>
                      <Input type="file" onChange={e => setFile(e.target.files?.[0] || null)} required />
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Upload
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10" />
          </div>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="document">Documents</SelectItem>
              <SelectItem value="video">Videos</SelectItem>
              <SelectItem value="audio">Audio</SelectItem>
              <SelectItem value="link">Links</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Resources</h3>
              <p className="text-muted-foreground">Upload learning materials to share with your school.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map(r => {
              const Icon = typeIcons[r.resource_type] || FileText;
              return (
                <Card key={r.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium truncate">{r.title}</h3>
                        {r.description && <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{r.description}</p>}
                        <div className="flex flex-wrap gap-1 mt-2">
                          {r.subject && <Badge variant="secondary" className="text-xs">{r.subject}</Badge>}
                          {r.grade_level && <Badge variant="outline" className="text-xs">{r.grade_level}</Badge>}
                          {r.category && <Badge variant="outline" className="text-xs">{r.category}</Badge>}
                        </div>
                        {(r.file_url || r.external_url) && (
                          <Button size="sm" variant="link" className="px-0 mt-2" asChild>
                            <a href={r.file_url || r.external_url} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="h-3 w-3 mr-1" /> Open
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
