import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  variant?: "default" | "primary" | "secondary" | "accent";
  className?: string;
}

const variantStyles = {
  default: "bg-card",
  primary: "gradient-primary text-primary-foreground",
  secondary: "gradient-secondary text-secondary-foreground",
  accent: "gradient-accent text-accent-foreground",
};

export function StatCard({
  title,
  value,
  icon,
  trend,
  variant = "default",
  className,
}: StatCardProps) {
  const isColored = variant !== "default";

  return (
    <div
      className={cn(
        "stat-card animate-fade-in",
        variantStyles[variant],
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p
            className={cn(
              "text-sm font-medium",
              isColored ? "text-current/80" : "text-muted-foreground"
            )}
          >
            {title}
          </p>
          <p className="text-3xl font-bold font-display">{value}</p>
          {trend && (
            <div
              className={cn(
                "flex items-center gap-1 text-sm",
                isColored
                  ? "text-current/80"
                  : trend.isPositive
                  ? "text-success"
                  : "text-destructive"
              )}
            >
              {trend.isPositive ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <TrendingDown className="h-4 w-4" />
              )}
              <span>{Math.abs(trend.value)}% from last month</span>
            </div>
          )}
        </div>
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-xl",
            isColored ? "bg-white/20" : "bg-primary/10"
          )}
        >
          <div className={cn(isColored ? "text-current" : "text-primary")}>
            {icon}
          </div>
        </div>
      </div>
    </div>
  );
}
