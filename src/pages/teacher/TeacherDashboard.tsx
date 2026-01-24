import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Users,
  BookOpen,
  ClipboardCheck,
  Clock,
  CheckSquare,
  FileText,
  Calendar,
  Bell,
} from "lucide-react";

const stats = [
  {
    title: "My Classes",
    value: "4",
    icon: <BookOpen className="h-6 w-6" />,
    variant: "primary" as const,
  },
  {
    title: "Total Students",
    value: "142",
    icon: <Users className="h-6 w-6" />,
    variant: "secondary" as const,
  },
  {
    title: "Today's Attendance",
    value: "94%",
    icon: <ClipboardCheck className="h-6 w-6" />,
    variant: "default" as const,
  },
  {
    title: "Pending Tasks",
    value: "7",
    icon: <Clock className="h-6 w-6" />,
    variant: "default" as const,
  },
];

const todayClasses = [
  { time: "08:00", class: "Grade 7A", subject: "Mathematics", room: "Room 12" },
  { time: "09:30", class: "Grade 8B", subject: "Mathematics", room: "Room 15" },
  { time: "11:00", class: "Grade 6A", subject: "Mathematics", room: "Room 8" },
  { time: "14:00", class: "Grade 9A", subject: "Mathematics", room: "Room 20" },
];

const activities = [
  {
    id: "1",
    title: "Attendance marked",
    description: "Grade 7A - 32/35 present",
    time: "1 hour ago",
    type: "success" as const,
  },
  {
    id: "2",
    title: "Scheme updated",
    description: "Week 15 plan added for Grade 8B",
    time: "Yesterday",
    type: "info" as const,
  },
  {
    id: "3",
    title: "Assessment due",
    description: "Grade 9A mid-term grades pending",
    time: "In 2 days",
    type: "warning" as const,
  },
];

const quickActions = [
  { id: "1", label: "Mark Attendance", icon: <CheckSquare />, variant: "primary" as const },
  { id: "2", label: "Update Scheme", icon: <FileText /> },
  { id: "3", label: "View Timetable", icon: <Calendar /> },
  { id: "4", label: "Announcements", icon: <Bell /> },
];

export default function TeacherDashboard() {
  return (
    <DashboardLayout
      role="teacher"
      schoolName="Riverside Primary School"
      userName="Mr. Banda"
    >
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Good morning, Mr. Banda!</h1>
          <p className="text-muted-foreground mt-1">
            You have 4 classes scheduled for today.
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
          {/* Today's Schedule */}
          <div className="lg:col-span-2">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle className="font-display">Today's Schedule</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {todayClasses.map((item, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="text-center">
                          <span className="text-lg font-bold text-primary">
                            {item.time}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium">{item.class}</p>
                          <p className="text-sm text-muted-foreground">
                            {item.subject} • {item.room}
                          </p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm">
                        Mark Attendance
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <QuickActions actions={quickActions} />
            <RecentActivity activities={activities} />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
