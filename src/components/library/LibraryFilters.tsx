import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search } from "lucide-react";
import type { LibraryFilters as FiltersType } from "@/hooks/useLibrary";
import { ALL_GRADE_LEVELS, RESOURCE_CATEGORIES } from "@/hooks/useLibrary";

interface Props {
  filters: FiltersType;
  onChange: (filters: FiltersType) => void;
  curricula: string[];
  subjects: string[];
  compact?: boolean;
}

export function LibraryFilters({ filters, onChange, curricula, subjects, compact }: Props) {
  const set = (key: keyof FiltersType, value: string) => onChange({ ...filters, [key]: value });

  return (
    <div className={`flex flex-wrap gap-3 ${compact ? "" : ""}`}>
      <div className="relative flex-1 min-w-[200px] max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by title, subject, topic, author..."
          value={filters.search}
          onChange={(e) => set("search", e.target.value)}
          className="pl-10"
        />
      </div>
      <Select value={filters.curriculum} onValueChange={(v) => set("curriculum", v)}>
        <SelectTrigger className="w-[140px]"><SelectValue placeholder="Curriculum" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Curricula</SelectItem>
          {curricula.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={filters.gradeLevel} onValueChange={(v) => set("gradeLevel", v)}>
        <SelectTrigger className="w-[130px]"><SelectValue placeholder="Grade" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Grades</SelectItem>
          {ALL_GRADE_LEVELS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
        </SelectContent>
      </Select>
      {!compact && (
        <>
          <Select value={filters.subject} onValueChange={(v) => set("subject", v)}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filters.resourceType} onValueChange={(v) => set("resourceType", v)}>
            <SelectTrigger className="w-[130px]"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="document">Documents</SelectItem>
              <SelectItem value="video">Videos</SelectItem>
              <SelectItem value="audio">Audio</SelectItem>
              <SelectItem value="link">Links</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filters.category} onValueChange={(v) => set("category", v)}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {RESOURCE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </>
      )}
    </div>
  );
}
