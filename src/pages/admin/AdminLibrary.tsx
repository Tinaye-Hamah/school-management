import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Search, FileText, Video, Music, Link2, Trash2, Loader2, Upload, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

const resourceTypeIcons: Record<string, any> = {
  document: FileText,
  video: Video,
  audio: Music,
  link: Link2,
};

const resourceTypeLabels: Record<string, string> = {
  document: "Document",
  video: "Video",
  audio: "Audio",
  link: "External Link",
};

export default function AdminLibrary() {
  const { schoolId, user } = useAuth();
  const { toast } = useToast();
  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    resource_type: "document",
    external_url: "",
    subject: "",
    grade_level: "",
    category: "",
  });
  const [file, setFile] = useState<File | null>(null);

  const fetchResources = async () => {
    if (!schoolId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("library_resources")
      .select("*")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (!error) setResources(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchResources(); }, [schoolId]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    setIsSubmitting(true);

    try {
      let fileUrl = null;
      let fileSize = null;
      let mimeType = null;

      if (file && formData.resource_type !== "link") {
        setUploading(true);
        const ext = file.name.split(".").pop();
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("library")
          .upload(path, file);

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from("library").getPublicUrl(path);
        fileUrl = urlData.publicUrl;
        fileSize = file.size;
        mimeType = file.type;
        setUploading(false);
      }

      const { error } = await supabase.from("library_resources").insert({
        school_id: schoolId,
        uploaded_by: user.id,
        title: formData.title,
        description: formData.description || null,
        resource_type: formData.resource_type,
        file_url: fileUrl,
        external_url: formData.resource_type === "link" ? formData.external_url : null,
        subject: formData.subject || null,
        grade_level: formData.grade_level || null,
        category: formData.category || null,
        file_size: fileSize,
        mime_type: mimeType,
      });

      if (error) throw error;

      toast({ title: "Resource added successfully" });
      setIsDialogOpen(false);
      setFormData({ title: "", description: "", resource_type: "document", external_url: "", subject: "", grade_level: "", category: "" });
      setFile(null);
      fetchResources();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this resource?")) return;
    const { error } = await supabase.from("library_resources").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Resource deleted" });
      fetchResources();
    }
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "-";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  const filtered = resources.filter(r => {
    const matchSearch = r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.subject || "").toLowerCase().includes(searchTerm.toLowerCase());
    const matchType = filterType === "all" || r.resource_type === filterType;
    return matchSearch && matchType;
  });

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">E-Library</h1>
            <p className="text-muted-foreground mt-1">Manage school learning resources.</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" /> Add Resource</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <form onSubmit={handleUpload}>
                <DialogHeader>
                  <DialogTitle>Add Library Resource</DialogTitle>
                </DialogHeader>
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
                          <SelectItem value="document">Document (PDF)</SelectItem>
                          <SelectItem value="video">Video</SelectItem>
                          <SelectItem value="audio">Audio</SelectItem>
                          <SelectItem value="link">External Link</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Subject</Label>
                      <Input value={formData.subject} onChange={e => setFormData({ ...formData, subject: e.target.value })} placeholder="e.g. Mathematics" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Grade Level</Label>
                      <Input value={formData.grade_level} onChange={e => setFormData({ ...formData, grade_level: e.target.value })} placeholder="e.g. Grade 5" />
                    </div>
                    <div className="grid gap-2">
                      <Label>Category</Label>
                      <Input value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} placeholder="e.g. Textbook, Past Paper" />
                    </div>
                  </div>
                  {formData.resource_type === "link" ? (
                    <div className="grid gap-2">
                      <Label>URL *</Label>
                      <Input type="url" value={formData.external_url} onChange={e => setFormData({ ...formData, external_url: e.target.value })} required placeholder="https://..." />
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
                    {uploading ? "Uploading..." : "Add Resource"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search resources..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10" />
          </div>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="document">Documents</SelectItem>
              <SelectItem value="video">Videos</SelectItem>
              <SelectItem value="audio">Audio</SelectItem>
              <SelectItem value="link">Links</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Resources Table */}
        <Card>
          <CardContent className="pt-6">
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
            ) : filtered.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No resources found.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(r => {
                    const Icon = resourceTypeIcons[r.resource_type] || FileText;
                    return (
                      <TableRow key={r.id}>
                        <TableCell><Icon className="h-4 w-4 text-muted-foreground" /></TableCell>
                        <TableCell className="font-medium">{r.title}</TableCell>
                        <TableCell>{r.subject || "-"}</TableCell>
                        <TableCell>{r.grade_level || "-"}</TableCell>
                        <TableCell><Badge variant="outline">{r.category || "General"}</Badge></TableCell>
                        <TableCell className="text-sm">{formatFileSize(r.file_size)}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {(r.file_url || r.external_url) && (
                              <Button size="sm" variant="ghost" asChild>
                                <a href={r.file_url || r.external_url} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => handleDelete(r.id)}>
                              <Trash2 className="h-3 w-3 text-destructive" />
                            </Button>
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
      </div>
    </DashboardLayout>
  );
}
