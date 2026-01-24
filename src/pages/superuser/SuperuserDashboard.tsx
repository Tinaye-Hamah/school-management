import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { QuickActions } from "@/components/dashboard/QuickActions";
import {
  Building2,
  Users,
  CreditCard,
  AlertTriangle,
  Plus,
  Ban,
  RefreshCw,
  FileText,
} from "lucide-react";

const stats = [
  {
    title: "Total Schools",
    value: "47",
    icon: <Building2 className="h-6 w-6" />,
    trend: { value: 12, isPositive: true },
    variant: "primary" as const,
  },
  {
    title: "Active Subscriptions",
    value: "42",
    icon: <CreditCard className="h-6 w-6" />,
    trend: { value: 8, isPositive: true },
    variant: "secondary" as const,
  },
  {
    title: "Total Users",
    value: "1,234",
    icon: <Users className="h-6 w-6" />,
    trend: { value: 23, isPositive: true },
    variant: "default" as const,
  },
  {
    title: "Pending Issues",
    value: "5",
    icon: <AlertTriangle className="h-6 w-6" />,
    variant: "default" as const,
  },
];

const activities = [
  {
    id: "1",
    title: "New school registered",
    description: "Riverside Primary School joined the platform",
    time: "2 min ago",
    type: "success" as const,
  },
  {
    id: "2",
    title: "Subscription renewed",
    description: "Greenfield Secondary renewed for 12 months",
    time: "1 hour ago",
    type: "info" as const,
  },
  {
    id: "3",
    title: "Payment failed",
    description: "Valley Primary - retry scheduled",
    time: "3 hours ago",
    type: "error" as const,
  },
  {
    id: "4",
    title: "Access suspended",
    description: "Mountain View School - subscription expired",
    time: "1 day ago",
    type: "warning" as const,
  },
];

const quickActions = [
  { id: "1", label: "Add School", icon: <Plus />, variant: "primary" as const },
  { id: "2", label: "Suspend Access", icon: <Ban /> },
  { id: "3", label: "Renew Subs", icon: <RefreshCw /> },
  { id: "4", label: "View Reports", icon: <FileText /> },
];

export default function SuperuserDashboard() {
  return (
    <DashboardLayout role="superuser" userName="System Admin">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Platform Overview</h1>
          <p className="text-muted-foreground mt-1">
            Manage all schools and subscriptions from here.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <StatCard key={stat.title} {...stat} />
          ))}
        </div>

        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <RecentActivity activities={activities} />
          </div>
          <div>
            <QuickActions actions={quickActions} />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
