import { useState, useEffect, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, BookOpen, Sparkles, Library as LibraryIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLibrary, DEFAULT_FILTERS } from "@/hooks/useLibrary";
import { LibraryFilters } from "@/components/library/LibraryFilters";
import { LibraryResourceCard } from "@/components/library/LibraryResourceCard";
import type { LibraryResource, LibraryFilters as FiltersType } from "@/hooks/useLibrary";

interface Recommendation {
  resource_id: string;
  reason: string;
  relevance_score: number;
}

export default function StudentLibrary() {
  const { user } = useAuth();
  const [studentSchoolId, setStudentSchoolId] = useState<string | null>(null);
  const [studentGrade, setStudentGrade] = useState<string | null>(null);
  const [studentSubjects, setStudentSubjects] = useState<string[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);

  // Fetch student context
  useEffect(() => {
    const fetchStudentContext = async () => {
      if (!user) return;
      const { data: access } = await supabase
        .from("student_access")
        .select("school_id, student_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!access) return;
      setStudentSchoolId(access.school_id);

      // Get student's class and grade
      const { data: student } = await supabase
        .from("students")
        .select("class_id")
        .eq("id", access.student_id)
        .maybeSingle();

      if (student?.class_id) {
        const { data: classData } = await supabase
          .from("classes")
          .select("grade_level")
          .eq("id", student.class_id)
          .maybeSingle();
        if (classData) setStudentGrade(classData.grade_level);
      }
    };
    fetchStudentContext();
  }, [user]);

  const { resources, loading, schoolCurricula, schoolSubjects, recordView, filterResources } = useLibrary(studentSchoolId);
  const [filters, setFilters] = useState<FiltersType>(DEFAULT_FILTERS);

  const publishedResources = resources.filter((r) => r.is_published);

  // Fetch AI recommendations
  const fetchRecommendations = useCallback(async () => {
    if (!publishedResources.length || !studentGrade) return;
    setLoadingRecs(true);
    try {
      const { data, error } = await supabase.functions.invoke("library-recommendations", {
        body: {
          resources: publishedResources,
          studentGrade,
          studentSubjects,
          curricula: schoolCurricula,
          recentlyViewed: [],
        },
      });
      if (!error && data?.recommendations) {
        setRecommendations(data.recommendations);
      }
    } catch (e) {
      console.error("Recommendation error:", e);
    } finally {
      setLoadingRecs(false);
    }
  }, [publishedResources.length, studentGrade, schoolCurricula.length]);

  useEffect(() => {
    if (publishedResources.length > 0 && studentGrade) {
      fetchRecommendations();
    }
  }, [publishedResources.length, studentGrade]);

  const handleOpen = (r: LibraryResource) => {
    recordView(r.id);
    window.open(r.file_url || r.external_url || "", "_blank");
  };

  const filtered = filterResources(filters, true);

  // Build recommended resources list
  const recommendedResources = recommendations
    .map((rec) => ({
      resource: publishedResources.find((r) => r.id === rec.resource_id),
      reason: rec.reason,
    }))
    .filter((r) => r.resource) as { resource: LibraryResource; reason: string }[];

  // Build grade-specific shelf
  const myGradeResources = studentGrade
    ? publishedResources.filter((r) => (r.grade_levels || []).includes(studentGrade))
    : [];

  return (
    <DashboardLayout role="student" userName="Student">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-3">
            <LibraryIcon className="h-8 w-8 text-primary" /> E-Library
          </h1>
          <p className="text-muted-foreground mt-1">
            Your personalized learning hub
            {studentGrade && <> • {studentGrade}</>}
            {schoolCurricula.length > 0 && <> • {schoolCurricula.join(", ")}</>}
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : publishedResources.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Resources Available</h3>
              <p className="text-muted-foreground">Check back later for learning materials.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* AI Recommendations */}
            {recommendedResources.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" /> Recommended For You
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {recommendedResources.slice(0, 6).map(({ resource, reason }) => (
                    <LibraryResourceCard
                      key={resource.id}
                      resource={resource}
                      onOpen={handleOpen}
                      reason={reason}
                    />
                  ))}
                </div>
              </div>
            )}
            {loadingRecs && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading personalized recommendations...
              </div>
            )}

            {/* My Grade Shelf */}
            {myGradeResources.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold mb-3">📖 My {studentGrade} Resources</h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {myGradeResources.slice(0, 6).map((r) => (
                    <LibraryResourceCard key={r.id} resource={r} onOpen={handleOpen} showViewCount />
                  ))}
                </div>
              </div>
            )}

            {/* Curriculum Shelves */}
            {schoolCurricula.map((curriculum) => {
              const currResources = publishedResources.filter(
                (r) => (r.curricula || []).includes(curriculum)
              );
              if (currResources.length === 0) return null;
              return (
                <div key={curriculum}>
                  <h2 className="text-lg font-semibold mb-3">📚 {curriculum} Library</h2>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {currResources.slice(0, 6).map((r) => (
                      <LibraryResourceCard key={r.id} resource={r} onOpen={handleOpen} showViewCount />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Browse All with Filters */}
            <div>
              <h2 className="text-lg font-semibold mb-3">🔍 Browse All Resources</h2>
              <LibraryFilters
                filters={filters}
                onChange={setFilters}
                curricula={schoolCurricula}
                subjects={schoolSubjects}
                compact
              />
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-4">
                {filtered.map((r) => (
                  <LibraryResourceCard key={r.id} resource={r} onOpen={handleOpen} showViewCount />
                ))}
              </div>
              {filtered.length === 0 && (
                <p className="text-center text-muted-foreground py-8">No resources match your filters.</p>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
