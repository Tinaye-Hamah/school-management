import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { QuickActions } from "@/components/dashboard/QuickActions";
import {
  Users,
  GraduationCap,
  DollarSign,
  BookOpen,
  UserPlus,
  MessageSquare,
  Receipt,
  ClipboardList,
} from "lucide-react";

const stats = [
  {
    title: "Total Students",
    value: "456",
    icon: <Users className="h-6 w-6" />,
    trend: { value: 5, isPositive: true },
    variant: "primary" as const,
  },
  {
    title: "Teachers",
    value: "28",
    icon: <GraduationCap className="h-6 w-6" />,
    variant: "secondary" as const,
  },
  {
    title: "Fees Collected",
    value: "$12,450",
    icon: <DollarSign className="h-6 w-6" />,
    trend: { value: 15, isPositive: true },
    variant: "accent" as const,
  },
  {
    title: "Active Classes",
    value: "18",
    icon: <BookOpen className="h-6 w-6" />,
    variant: "default" as const,
  },
];

const activities = [
  {
    id: "1",
    title: "New student enrolled",
    description: "John Smith added to Grade 7A",
    time: "5 min ago",
    type: "success" as const,
  },
  {
    id: "2",
    title: "Fee payment received",
    description: "$150 from Mary Johnson (Grade 5B)",
    time: "30 min ago",
    type: "info" as const,
  },
  {
    id: "3",
    title: "SMS sent to parents",
    description: "Meeting reminder - 45 recipients",
    time: "2 hours ago",
    type: "info" as const,
  },
  {
    id: "4",
    title: "Attendance flagged",
    description: "Grade 8B - 5 absent students",
    time: "3 hours ago",
    type: "warning" as const,
  },
  {
    id: "5",
    title: "Report generated",
    description: "Monthly financial summary ready",
    time: "1 day ago",
    type: "success" as const,
  },
];

const quickActions = [
  { id: "1", label: "Add Student", icon: <UserPlus />, variant: "primary" as const },
  { id: "2", label: "Send SMS", icon: <MessageSquare /> },
  { id: "3", label: "Record Payment", icon: <Receipt /> },
  { id: "4", label: "View Reports", icon: <ClipboardList /> },
];

export default function AdminDashboard() {
  return (
    <DashboardLayout
      role="admin"
      schoolName="Riverside Primary School"
      userName="Principal Moyo"
    >
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">School Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Welcome back! Here's what's happening at your school today.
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
