import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, FileText, Video, Music, Link2, Loader2, ExternalLink, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const typeIcons: Record<string, any> = { document: FileText, video: Video, audio: Music, link: Link2 };

export default function StudentLibrary() {
  const { user } = useAuth();
  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");

  useEffect(() => {
    const fetchResources = async () => {
      if (!user) return;

      const { data: access } = await supabase
        .from("student_access")
        .select("school_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!access) { setLoading(false); return; }

      const { data } = await supabase
        .from("library_resources")
        .select("*")
        .eq("school_id", access.school_id)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      setResources(data || []);
      setLoading(false);
    };
    fetchResources();
  }, [user]);

  const filtered = resources.filter(r => {
    const matchSearch = r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.subject || "").toLowerCase().includes(searchTerm.toLowerCase());
    const matchType = filterType === "all" || r.resource_type === filterType;
    return matchSearch && matchType;
  });

  return (
    <DashboardLayout role="student" userName="Student">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">E-Library</h1>
          <p className="text-muted-foreground mt-1">Browse learning resources shared by your school.</p>
        </div>

        <div className="flex gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search resources..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10" />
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
              <h3 className="text-lg font-semibold mb-2">No Resources Available</h3>
              <p className="text-muted-foreground">Check back later for learning materials.</p>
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
