import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface LibraryResource {
  id: string;
  school_id: string;
  uploaded_by: string;
  title: string;
  description: string | null;
  resource_type: string;
  file_url: string | null;
  external_url: string | null;
  subject: string | null;
  grade_level: string | null;
  grade_levels: string[];
  curricula: string[];
  category: string | null;
  topic: string | null;
  keywords: string[];
  term: string | null;
  is_general: boolean;
  is_published: boolean;
  file_size: number | null;
  mime_type: string | null;
  view_count: number;
  author: string | null;
  created_at: string;
  updated_at: string;
}

export interface LibraryFilters {
  search: string;
  resourceType: string;
  curriculum: string;
  gradeLevel: string;
  subject: string;
  category: string;
  term: string;
}

export const DEFAULT_FILTERS: LibraryFilters = {
  search: "",
  resourceType: "all",
  curriculum: "all",
  gradeLevel: "all",
  subject: "all",
  category: "all",
  term: "all",
};

const RESOURCE_CATEGORIES = [
  "Textbook",
  "Past Paper",
  "Marking Scheme",
  "Notes",
  "Worksheet",
  "Revision Pack",
  "Study Guide",
  "Reference Material",
  "Audio Lesson",
  "Video Lesson",
  "General",
];

const GRADE_LEVELS_PRIMARY = ["ECD A", "ECD B", "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6", "Grade 7"];
const GRADE_LEVELS_SECONDARY = ["Form 1", "Form 2", "Form 3", "Form 4", "Form 5", "Form 6"];
const ALL_GRADE_LEVELS = [...GRADE_LEVELS_PRIMARY, ...GRADE_LEVELS_SECONDARY];

export { RESOURCE_CATEGORIES, ALL_GRADE_LEVELS };

export function useLibrary(schoolIdOverride?: string | null) {
  const { schoolId: authSchoolId, user } = useAuth();
  const schoolId = schoolIdOverride ?? authSchoolId;
  const [resources, setResources] = useState<LibraryResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [schoolCurricula, setSchoolCurricula] = useState<string[]>([]);
  const [schoolSubjects, setSchoolSubjects] = useState<string[]>([]);

  const fetchResources = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    const { data } = await supabase
      .from("library_resources")
      .select("*")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });
    setResources((data as any[] || []) as LibraryResource[]);
    setLoading(false);
  }, [schoolId]);

  const fetchSchoolMeta = useCallback(async () => {
    if (!schoolId) return;
    const [schoolRes, subjectsRes] = await Promise.all([
      supabase.from("schools").select("curricula").eq("id", schoolId).single(),
      supabase.from("subjects").select("name").eq("school_id", schoolId),
    ]);
    setSchoolCurricula(schoolRes.data?.curricula || ["ZIMSEC"]);
    setSchoolSubjects([...new Set((subjectsRes.data || []).map((s: any) => s.name))]);
  }, [schoolId]);

  useEffect(() => {
    fetchResources();
    fetchSchoolMeta();
  }, [fetchResources, fetchSchoolMeta]);

  const recordView = useCallback(async (resourceId: string) => {
    if (!user || !schoolId) return;
    await Promise.all([
      (supabase as any).from("library_resource_views").insert({
        resource_id: resourceId,
        user_id: user.id,
        school_id: schoolId,
      }),
      (supabase as any).rpc("increment_view_count", { _resource_id: resourceId }),
    ]);
  }, [user, schoolId]);

  const filterResources = useCallback((filters: LibraryFilters, publishedOnly = false) => {
    return resources.filter((r) => {
      if (publishedOnly && !r.is_published) return false;
      const s = filters.search.toLowerCase();
      const matchSearch = !s ||
        r.title.toLowerCase().includes(s) ||
        (r.subject || "").toLowerCase().includes(s) ||
        (r.topic || "").toLowerCase().includes(s) ||
        (r.author || "").toLowerCase().includes(s) ||
        (r.keywords || []).some((k) => k.toLowerCase().includes(s));
      const matchType = filters.resourceType === "all" || r.resource_type === filters.resourceType;
      const matchCurriculum = filters.curriculum === "all" || r.is_general || (r.curricula || []).includes(filters.curriculum);
      const matchGrade = filters.gradeLevel === "all" || (r.grade_levels || []).includes(filters.gradeLevel);
      const matchSubject = filters.subject === "all" || r.subject === filters.subject;
      const matchCategory = filters.category === "all" || r.category === filters.category;
      const matchTerm = filters.term === "all" || r.term === filters.term;
      return matchSearch && matchType && matchCurriculum && matchGrade && matchSubject && matchCategory && matchTerm;
    });
  }, [resources]);

  const getShelvesForCurriculum = useCallback((curriculum: string) => {
    const curriculumResources = resources.filter(
      (r) => r.is_published && ((r.curricula || []).includes(curriculum) || r.is_general)
    );
    const gradeMap = new Map<string, LibraryResource[]>();
    curriculumResources.forEach((r) => {
      (r.grade_levels || []).forEach((g) => {
        if (!gradeMap.has(g)) gradeMap.set(g, []);
        gradeMap.get(g)!.push(r);
      });
      if ((r.grade_levels || []).length === 0) {
        if (!gradeMap.has("General")) gradeMap.set("General", []);
        gradeMap.get("General")!.push(r);
      }
    });
    return gradeMap;
  }, [resources]);

  return {
    resources,
    loading,
    schoolCurricula,
    schoolSubjects,
    fetchResources,
    recordView,
    filterResources,
    getShelvesForCurriculum,
    schoolId,
    user,
  };
}
