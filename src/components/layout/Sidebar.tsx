import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  DollarSign,
  MessageSquare,
  Settings,
  LogOut,
  School,
  ClipboardList,
  Calendar,
  FileText,
  Bell,
  Building2,
  CreditCard,
  Shield,
} from "lucide-react";

interface SidebarProps {
  role: "superuser" | "admin" | "teacher";
  schoolName?: string;
}

const superuserLinks = [
  { href: "/superuser", label: "Dashboard", icon: LayoutDashboard },
  { href: "/superuser/schools", label: "Schools", icon: Building2 },
  { href: "/superuser/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/superuser/access", label: "Access Control", icon: Shield },
  { href: "/superuser/settings", label: "Settings", icon: Settings },
];

const adminLinks = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/students", label: "Students", icon: Users },
  { href: "/admin/teachers", label: "Teachers", icon: GraduationCap },
  { href: "/admin/classes", label: "Classes", icon: BookOpen },
  { href: "/admin/finances", label: "Finances", icon: DollarSign },
  { href: "/admin/communication", label: "Communication", icon: MessageSquare },
  { href: "/admin/reports", label: "Reports", icon: FileText },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const teacherLinks = [
  { href: "/teacher", label: "Dashboard", icon: LayoutDashboard },
  { href: "/teacher/classes", label: "My Classes", icon: BookOpen },
  { href: "/teacher/register", label: "Attendance", icon: ClipboardList },
  { href: "/teacher/schemes", label: "Scheme Books", icon: FileText },
  { href: "/teacher/timetable", label: "Timetable", icon: Calendar },
  { href: "/teacher/announcements", label: "Announcements", icon: Bell },
  { href: "/teacher/settings", label: "Settings", icon: Settings },
];

const roleConfig = {
  superuser: {
    links: superuserLinks,
    title: "EduManage Pro",
    subtitle: "Superuser Portal",
  },
  admin: {
    links: adminLinks,
    title: "School Admin",
    subtitle: "Management Portal",
  },
  teacher: {
    links: teacherLinks,
    title: "Teacher Portal",
    subtitle: "Manage Your Classes",
  },
};

export function Sidebar({ role, schoolName }: SidebarProps) {
  const location = useLocation();
  const config = roleConfig[role];

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 bg-sidebar">
      <div className="flex h-full flex-col">
        {/* Logo Section */}
        <div className="flex h-20 items-center gap-3 border-b border-sidebar-border px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-primary">
            <School className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-sidebar-foreground">
              {config.title}
            </h1>
            <p className="text-xs text-sidebar-foreground/60">
              {schoolName || config.subtitle}
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {config.links.map((link) => {
            const isActive = location.pathname === link.href;
            return (
              <Link
                key={link.href}
                to={link.href}
                className={cn(
                  "nav-link",
                  isActive && "nav-link-active"
                )}
              >
                <link.icon className="h-5 w-5" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-sidebar-border p-4">
          <Link
            to="/"
            className="nav-link text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <LogOut className="h-5 w-5" />
            <span>Sign Out</span>
          </Link>
        </div>
      </div>
    </aside>
  );
}
