import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { FileText, Video, Music, Link2, Trash2, Loader2, ExternalLink, Eye, EyeOff, BookOpen, BarChart3, Library as LibraryIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useLibrary, DEFAULT_FILTERS } from "@/hooks/useLibrary";
import { LibraryFilters } from "@/components/library/LibraryFilters";
import { LibraryUploadDialog } from "@/components/library/LibraryUploadDialog";
import { LibraryAnalytics } from "@/components/library/LibraryAnalytics";
import type { LibraryResource, LibraryFilters as FiltersType } from "@/hooks/useLibrary";

const typeIcons: Record<string, any> = { document: FileText, video: Video, audio: Music, link: Link2 };

export default function AdminLibrary() {
  const { toast } = useToast();
  const { resources, loading, schoolCurricula, schoolSubjects, fetchResources, schoolId, user } = useLibrary();
  const [filters, setFilters] = useState<FiltersType>(DEFAULT_FILTERS);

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

  const togglePublish = async (r: LibraryResource) => {
    const { error } = await supabase
      .from("library_resources")
      .update({ is_published: !r.is_published } as any)
      .eq("id", r.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      fetchResources();
    }
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "-";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  const filtered = resources.filter((r) => {
    const s = filters.search.toLowerCase();
    const matchSearch = !s ||
      r.title.toLowerCase().includes(s) ||
      (r.subject || "").toLowerCase().includes(s) ||
      (r.topic || "").toLowerCase().includes(s);
    const matchType = filters.resourceType === "all" || r.resource_type === filters.resourceType;
    const matchCurriculum = filters.curriculum === "all" || r.is_general || (r.curricula || []).includes(filters.curriculum);
    const matchGrade = filters.gradeLevel === "all" || (r.grade_levels || []).includes(filters.gradeLevel);
    const matchSubject = filters.subject === "all" || r.subject === filters.subject;
    const matchCategory = filters.category === "all" || r.category === filters.category;
    return matchSearch && matchType && matchCurriculum && matchGrade && matchSubject && matchCategory;
  });

  if (!schoolId || !user) return null;

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-3">
              <LibraryIcon className="h-8 w-8 text-primary" /> E-Library
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage curriculum-synced learning resources • {schoolCurricula.join(", ")}
            </p>
          </div>
          <LibraryUploadDialog
            schoolId={schoolId}
            userId={user.id}
            curricula={schoolCurricula}
            subjects={schoolSubjects}
            onUploaded={fetchResources}
          />
        </div>

        <Tabs defaultValue="resources">
          <TabsList>
            <TabsTrigger value="resources" className="gap-2">
              <BookOpen className="h-4 w-4" /> Resources ({resources.length})
            </TabsTrigger>
            <TabsTrigger value="analytics" className="gap-2">
              <BarChart3 className="h-4 w-4" /> Analytics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="resources" className="space-y-4 mt-4">
            <LibraryFilters
              filters={filters}
              onChange={setFilters}
              curricula={schoolCurricula}
              subjects={schoolSubjects}
            />

            <Card>
              <CardContent className="pt-6">
                {loading ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                ) : filtered.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No resources match your filters.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">Type</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Curriculum</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Grade(s)</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Views</TableHead>
                        <TableHead>Published</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((r) => {
                        const Icon = typeIcons[r.resource_type] || FileText;
                        return (
                          <TableRow key={r.id}>
                            <TableCell><Icon className="h-4 w-4 text-muted-foreground" /></TableCell>
                            <TableCell>
                              <div>
                                <span className="font-medium">{r.title}</span>
                                {r.topic && <span className="text-xs text-muted-foreground block">{r.topic}</span>}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {r.is_general ? (
                                  <Badge variant="outline" className="text-[10px]">General</Badge>
                                ) : (r.curricula || []).map((c) => (
                                  <Badge key={c} variant="default" className="text-[10px]">{c}</Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">{r.subject || "-"}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {(r.grade_levels || []).slice(0, 3).map((g) => (
                                  <Badge key={g} variant="outline" className="text-[10px]">{g}</Badge>
                                ))}
                                {(r.grade_levels || []).length > 3 && (
                                  <Badge variant="outline" className="text-[10px]">+{(r.grade_levels || []).length - 3}</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell><Badge variant="outline" className="text-[10px]">{r.category || "—"}</Badge></TableCell>
                            <TableCell className="text-sm">{r.view_count || 0}</TableCell>
                            <TableCell>
                              <Switch
                                checked={r.is_published}
                                onCheckedChange={() => togglePublish(r)}
                              />
                            </TableCell>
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
          </TabsContent>

          <TabsContent value="analytics" className="mt-4">
            <LibraryAnalytics schoolId={schoolId} resources={resources} />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
