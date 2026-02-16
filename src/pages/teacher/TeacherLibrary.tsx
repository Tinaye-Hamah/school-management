import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, BookOpen, Library as LibraryIcon } from "lucide-react";
import { useLibrary, DEFAULT_FILTERS } from "@/hooks/useLibrary";
import { LibraryFilters } from "@/components/library/LibraryFilters";
import { LibraryUploadDialog } from "@/components/library/LibraryUploadDialog";
import { LibraryResourceCard } from "@/components/library/LibraryResourceCard";
import type { LibraryResource, LibraryFilters as FiltersType } from "@/hooks/useLibrary";

export default function TeacherLibrary() {
  const { resources, loading, schoolCurricula, schoolSubjects, fetchResources, recordView, filterResources, schoolId, user } = useLibrary();
  const [filters, setFilters] = useState<FiltersType>(DEFAULT_FILTERS);

  const handleOpen = (r: LibraryResource) => {
    recordView(r.id);
    window.open(r.file_url || r.external_url || "", "_blank");
  };

  const filtered = filterResources(filters);

  if (!schoolId || !user) return null;

  return (
    <DashboardLayout role="teacher" userName="Teacher">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-3">
              <LibraryIcon className="h-8 w-8 text-primary" /> E-Library
            </h1>
            <p className="text-muted-foreground mt-1">
              Browse & upload curriculum-aligned resources • {schoolCurricula.join(", ")}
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

        <LibraryFilters
          filters={filters}
          onChange={setFilters}
          curricula={schoolCurricula}
          subjects={schoolSubjects}
        />

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Resources Found</h3>
              <p className="text-muted-foreground">Try adjusting your filters or upload new resources.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Curriculum Shelves */}
            {schoolCurricula.map((curriculum) => {
              const currResources = filtered.filter(
                (r) => (r.curricula || []).includes(curriculum) || r.is_general
              );
              if (currResources.length === 0) return null;
              return (
                <div key={curriculum}>
                  <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    📚 {curriculum} Resources
                    <span className="text-sm font-normal text-muted-foreground">({currResources.length})</span>
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {currResources.slice(0, 9).map((r) => (
                      <LibraryResourceCard key={r.id} resource={r} onOpen={handleOpen} showViewCount />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* General Resources */}
            {(() => {
              const generalResources = filtered.filter((r) => r.is_general);
              if (generalResources.length === 0) return null;
              return (
                <div>
                  <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    🌐 General Resources
                    <span className="text-sm font-normal text-muted-foreground">({generalResources.length})</span>
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {generalResources.map((r) => (
                      <LibraryResourceCard key={r.id} resource={r} onOpen={handleOpen} showViewCount />
                    ))}
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
