import { cn } from "@/lib/utils";

interface Activity {
  id: string;
  title: string;
  description: string;
  time: string;
  type: "info" | "success" | "warning" | "error";
}

interface RecentActivityProps {
  activities: Activity[];
  className?: string;
}

const typeStyles = {
  info: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  error: "bg-destructive/10 text-destructive",
};

export function RecentActivity({ activities, className }: RecentActivityProps) {
  return (
    <div className={cn("card-elevated p-6", className)}>
      <h3 className="font-display text-lg font-semibold mb-4">Recent Activity</h3>
      <div className="space-y-4">
        {activities.map((activity) => (
          <div
            key={activity.id}
            className="flex items-start gap-4 animate-slide-up"
          >
            <div
              className={cn(
                "mt-1 h-2 w-2 rounded-full",
                typeStyles[activity.type]
              )}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{activity.title}</p>
              <p className="text-xs text-muted-foreground truncate">
                {activity.description}
              </p>
            </div>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {activity.time}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
