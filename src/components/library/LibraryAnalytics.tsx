import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eye, TrendingUp, BookOpen, Users, BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { LibraryResource } from "@/hooks/useLibrary";

interface Props {
  schoolId: string;
  resources: LibraryResource[];
}

interface ViewStat {
  resource_id: string;
  count: number;
}

export function LibraryAnalytics({ schoolId, resources }: Props) {
  const [viewStats, setViewStats] = useState<ViewStat[]>([]);
  const [totalViews, setTotalViews] = useState(0);
  const [uniqueViewers, setUniqueViewers] = useState(0);

  useEffect(() => {
    const fetchAnalytics = async () => {
      const { data: views } = await (supabase as any)
        .from("library_resource_views")
        .select("resource_id, user_id")
        .eq("school_id", schoolId);

      if (views) {
        setTotalViews(views.length);
        setUniqueViewers(new Set(views.map((v: any) => v.user_id)).size);

        const counts = new Map<string, number>();
        views.forEach((v: any) => counts.set(v.resource_id, (counts.get(v.resource_id) || 0) + 1));
        setViewStats(
          Array.from(counts.entries())
            .map(([resource_id, count]) => ({ resource_id, count }))
            .sort((a, b) => b.count - a.count)
        );
      }
    };
    fetchAnalytics();
  }, [schoolId]);

  const topResources = viewStats.slice(0, 5).map((stat) => ({
    ...stat,
    resource: resources.find((r) => r.id === stat.resource_id),
  }));

  const gradeDistribution = new Map<string, number>();
  resources.forEach((r) => {
    (r.grade_levels || []).forEach((g) => gradeDistribution.set(g, (gradeDistribution.get(g) || 0) + 1));
  });

  const subjectDistribution = new Map<string, number>();
  resources.forEach((r) => {
    if (r.subject) subjectDistribution.set(r.subject, (subjectDistribution.get(r.subject) || 0) + 1);
  });

  const leastAccessed = resources
    .filter((r) => r.is_published)
    .sort((a, b) => (a.view_count || 0) - (b.view_count || 0))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <BookOpen className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{resources.length}</p>
                <p className="text-xs text-muted-foreground">Total Resources</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-accent flex items-center justify-center">
                <Eye className="h-5 w-5 text-accent-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalViews}</p>
                <p className="text-xs text-muted-foreground">Total Views</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-secondary flex items-center justify-center">
                <Users className="h-5 w-5 text-secondary-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold">{uniqueViewers}</p>
                <p className="text-xs text-muted-foreground">Unique Viewers</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center">
                <BarChart3 className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold">{resources.filter((r) => r.is_published).length}</p>
                <p className="text-xs text-muted-foreground">Published</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> Most Viewed Resources
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topResources.length === 0 ? (
              <p className="text-sm text-muted-foreground">No view data yet.</p>
            ) : (
              <div className="space-y-3">
                {topResources.map((item, i) => (
                  <div key={item.resource_id} className="flex items-center gap-3">
                    <span className="text-sm font-bold text-muted-foreground w-5">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.resource?.title || "Unknown"}</p>
                      <p className="text-xs text-muted-foreground">{item.resource?.subject || "—"}</p>
                    </div>
                    <Badge variant="secondary" className="text-xs">{item.count} views</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Eye className="h-4 w-4 text-muted-foreground" /> Least Accessed Resources
            </CardTitle>
          </CardHeader>
          <CardContent>
            {leastAccessed.length === 0 ? (
              <p className="text-sm text-muted-foreground">No resources yet.</p>
            ) : (
              <div className="space-y-3">
                {leastAccessed.map((r) => (
                  <div key={r.id} className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{r.title}</p>
                      <p className="text-xs text-muted-foreground">{r.subject || "—"} • {(r.grade_levels || []).join(", ") || "—"}</p>
                    </div>
                    <Badge variant="outline" className="text-xs">{r.view_count || 0} views</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Resources by Grade</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Array.from(gradeDistribution.entries())
                .sort((a, b) => b[1] - a[1])
                .map(([grade, count]) => (
                  <Badge key={grade} variant="outline" className="text-xs">{grade}: {count}</Badge>
                ))}
              {gradeDistribution.size === 0 && <p className="text-sm text-muted-foreground">No data.</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Resources by Subject</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Array.from(subjectDistribution.entries())
                .sort((a, b) => b[1] - a[1])
                .map(([subject, count]) => (
                  <Badge key={subject} variant="secondary" className="text-xs">{subject}: {count}</Badge>
                ))}
              {subjectDistribution.size === 0 && <p className="text-sm text-muted-foreground">No data.</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
