import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface QuickAction {
  id: string;
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  variant?: "default" | "primary" | "secondary";
}

interface QuickActionsProps {
  actions: QuickAction[];
  title?: string;
  className?: string;
}

export function QuickActions({
  actions,
  title = "Quick Actions",
  className,
}: QuickActionsProps) {
  return (
    <div className={cn("card-elevated p-6", className)}>
      <h3 className="font-display text-lg font-semibold mb-4">{title}</h3>
      <div className="grid grid-cols-2 gap-3">
        {actions.map((action) => (
          <Button
            key={action.id}
            variant={action.variant === "primary" ? "default" : "outline"}
            className="h-auto py-4 flex-col gap-2"
            onClick={action.onClick}
          >
            <span className="text-lg">{action.icon}</span>
            <span className="text-xs font-medium">{action.label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
