import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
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
  HelpCircle,
  Power,
  PenLine,
  Library,
  BarChart3,
  Wallet,
  Truck,
  Users2,
  Banknote,
  LineChart,
} from "lucide-react";

interface SidebarProps {
  role: "superuser" | "admin" | "teacher" | "student" | "bursar";
  schoolName?: string;
}

const bursarDashboardLink = { href: "/bursar", label: "Dashboard", icon: LayoutDashboard };

const studentLinks = [
  { href: "/student", label: "Dashboard", icon: LayoutDashboard },
  { href: "/student/results", label: "My Results", icon: BookOpen },
  { href: "/student/finances", label: "Finances", icon: DollarSign },
  { href: "/student/attendance", label: "Attendance", icon: ClipboardList },
  { href: "/student/timetable", label: "Timetable", icon: Calendar },
  { href: "/student/announcements", label: "Announcements", icon: Bell },
  { href: "/student/library", label: "E-Library", icon: Library },
];

const superuserLinks = [
  { href: "/superuser", label: "Dashboard", icon: LayoutDashboard },
  { href: "/superuser/schools", label: "Schools", icon: Building2 },
  { href: "/superuser/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/superuser/pending-users", label: "Pending Users", icon: Users },
];

const adminLinks = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/students", label: "Students", icon: Users },
  { href: "/admin/teachers", label: "Teachers", icon: GraduationCap },
  { href: "/admin/classes", label: "Classes", icon: BookOpen },
  { href: "/admin/subjects", label: "Subjects", icon: FileText },
  { href: "/admin/reports", label: "Reports & Marks", icon: BarChart3 },
  { href: "/admin/finances", label: "Fee Collection", icon: DollarSign },
  { href: "/admin/expenses", label: "Expenses", icon: Wallet },
  { href: "/admin/suppliers", label: "Suppliers", icon: Truck },
  { href: "/admin/payroll", label: "Payroll", icon: Users2 },
  { href: "/admin/income", label: "Other Income", icon: Banknote },
  { href: "/admin/financial-reports", label: "Financial Reports", icon: LineChart },
  { href: "/admin/library", label: "E-Library", icon: Library },
  { href: "/admin/communication", label: "Communication", icon: MessageSquare },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const teacherLinks = [
  { href: "/teacher", label: "Dashboard", icon: LayoutDashboard },
  { href: "/teacher/classes", label: "My Classes", icon: BookOpen },
  { href: "/teacher/marks", label: "Enter Marks", icon: PenLine },
  { href: "/teacher/register", label: "Attendance", icon: ClipboardList },
  { href: "/teacher/schemes", label: "Scheme Books", icon: FileText },
  { href: "/teacher/timetable", label: "My Timetable", icon: Calendar },
  { href: "/teacher/library", label: "E-Library", icon: Library },
  { href: "/teacher/communication", label: "Messages", icon: MessageSquare },
];

const bursarLinks = [
  { href: "/bursar", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/finances", label: "Fee Collection", icon: DollarSign },
  { href: "/admin/expenses", label: "Expenses", icon: Wallet },
  { href: "/admin/suppliers", label: "Suppliers", icon: Truck },
  { href: "/admin/payroll", label: "Payroll", icon: Users2 },
  { href: "/admin/income", label: "Other Income", icon: Banknote },
  { href: "/admin/financial-reports", label: "Financial Reports", icon: LineChart },
];

const roleConfig: Record<string, { links: typeof adminLinks; title: string; subtitle: string }> = {
  superuser: {
    links: superuserLinks,
    title: "EduManage Pro",
    subtitle: "Superuser Portal",
  },
  admin: {
    links: adminLinks,
    title: "Ronga",
    subtitle: "Smart School Management Made Simple",
  },
  bursar: {
    links: bursarLinks,
    title: "Ronga",
    subtitle: "Finance Portal",
  },
  teacher: {
    links: teacherLinks,
    title: "Teacher Portal",
    subtitle: "Manage Your Classes",
  },
  student: {
    links: studentLinks,
    title: "Ronga",
    subtitle: "Student Portal",
  },
};

export function Sidebar({ role, schoolName }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const config = roleConfig[role];

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 bg-sidebar border-r border-sidebar-border">
      <div className="flex h-full flex-col">
        {/* Logo Section */}
        <div className="flex h-20 items-center gap-3 border-b border-sidebar-border px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "hsl(180 65% 30%)" }}>
            <School className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-sidebar-foreground">
              {config.title}
            </h1>
            <p className="text-xs text-sidebar-foreground/50">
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
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 px-4 py-3 rounded-lg w-full text-sidebar-foreground/70 hover:text-destructive hover:bg-destructive/10 transition-all duration-200"
          >
            <Power className="h-5 w-5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
