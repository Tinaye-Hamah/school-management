import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, Video, Music, Link2, ExternalLink, Eye, Sparkles } from "lucide-react";
import type { LibraryResource } from "@/hooks/useLibrary";

const typeIcons: Record<string, any> = { document: FileText, video: Video, audio: Music, link: Link2 };
const typeColors: Record<string, string> = {
  document: "bg-blue-500/10 text-blue-600",
  video: "bg-purple-500/10 text-purple-600",
  audio: "bg-amber-500/10 text-amber-600",
  link: "bg-emerald-500/10 text-emerald-600",
};

interface Props {
  resource: LibraryResource;
  onOpen?: (resource: LibraryResource) => void;
  reason?: string;
  showViewCount?: boolean;
}

export function LibraryResourceCard({ resource: r, onOpen, reason, showViewCount }: Props) {
  const Icon = typeIcons[r.resource_type] || FileText;
  const colorClass = typeColors[r.resource_type] || "bg-primary/10 text-primary";

  return (
    <Card className="group hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 border-border/50">
      <CardContent className="pt-5 pb-4 px-5">
        <div className="flex items-start gap-3">
          <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${colorClass}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm truncate group-hover:text-primary transition-colors">{r.title}</h3>
            {r.description && (
              <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{r.description}</p>
            )}
            <div className="flex flex-wrap gap-1 mt-2">
              {(r.curricula || []).map((c) => (
                <Badge key={c} variant="default" className="text-[10px] px-1.5 py-0">{c}</Badge>
              ))}
              {r.subject && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{r.subject}</Badge>}
              {(r.grade_levels || []).slice(0, 2).map((g) => (
                <Badge key={g} variant="outline" className="text-[10px] px-1.5 py-0">{g}</Badge>
              ))}
              {r.category && <Badge variant="outline" className="text-[10px] px-1.5 py-0">{r.category}</Badge>}
              {r.is_general && <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-amber-300 text-amber-600">General</Badge>}
            </div>
            {reason && (
              <div className="flex items-center gap-1 mt-1.5 text-[10px] text-primary/80">
                <Sparkles className="h-3 w-3" />
                <span className="italic">{reason}</span>
              </div>
            )}
            <div className="flex items-center justify-between mt-2">
              {showViewCount && (
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Eye className="h-3 w-3" /> {r.view_count || 0} views
                </span>
              )}
              {(r.file_url || r.external_url) && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs px-2 ml-auto"
                  onClick={() => onOpen?.(r)}
                >
                  <ExternalLink className="h-3 w-3 mr-1" /> Open
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
