import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  RefreshCw,
  FileText,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface DashboardStats {
  totalSchools: number;
  activeSubscriptions: number;
  totalUsers: number;
  pendingIssues: number;
}

interface Activity {
  id: string;
  title: string;
  description: string;
  time: string;
  type: "success" | "info" | "warning" | "error";
}

export default function SuperuserDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalSchools: 0,
    activeSubscriptions: 0,
    totalUsers: 0,
    pendingIssues: 0,
  });
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      
      // Fetch schools count
      const { count: schoolsCount } = await supabase
        .from("schools")
        .select("*", { count: "exact", head: true });

      // Fetch active subscriptions
      const { count: activeSubsCount } = await supabase
        .from("schools")
        .select("*", { count: "exact", head: true })
        .eq("subscription_status", "active");

      // Fetch total users (profiles)
      const { count: usersCount } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true });

      // Fetch pending/expired subscriptions
      const { count: pendingCount } = await supabase
        .from("schools")
        .select("*", { count: "exact", head: true })
        .in("subscription_status", ["expired", "suspended"]);

      setStats({
        totalSchools: schoolsCount || 0,
        activeSubscriptions: activeSubsCount || 0,
        totalUsers: usersCount || 0,
        pendingIssues: pendingCount || 0,
      });

      // Fetch recent schools for activity
      const { data: recentSchools } = await supabase
        .from("schools")
        .select("id, name, created_at, subscription_status")
        .order("created_at", { ascending: false })
        .limit(5);

      if (recentSchools) {
        const activityItems: Activity[] = recentSchools.map((school) => ({
          id: school.id,
          title: school.subscription_status === "trial" ? "New school registered" : "School active",
          description: school.name,
          time: formatTimeAgo(new Date(school.created_at)),
          type: school.subscription_status === "active" ? "success" : 
                school.subscription_status === "trial" ? "info" : "warning",
        }));
        setActivities(activityItems);
      }

      setLoading(false);
    };

    fetchDashboardData();
  }, []);

  const formatTimeAgo = (date: Date) => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    return `${Math.floor(seconds / 86400)} days ago`;
  };

  const quickActions = [
    { 
      id: "1", 
      label: "Add School", 
      icon: <Plus />, 
      variant: "primary" as const,
      onClick: () => navigate("/superuser/schools"),
    },
    { 
      id: "2", 
      label: "Manage Subscriptions", 
      icon: <CreditCard />,
      onClick: () => navigate("/superuser/subscriptions"),
    },
    { 
      id: "3", 
      label: "View Schools", 
      icon: <Building2 />,
      onClick: () => navigate("/superuser/schools"),
    },
    { 
      id: "4", 
      label: "Renew Subs", 
      icon: <RefreshCw />,
      onClick: () => navigate("/superuser/subscriptions"),
    },
  ];

  const statCards = [
    {
      title: "Total Schools",
      value: loading ? "..." : stats.totalSchools.toString(),
      icon: <Building2 className="h-6 w-6" />,
      variant: "primary" as const,
    },
    {
      title: "Active Subscriptions",
      value: loading ? "..." : stats.activeSubscriptions.toString(),
      icon: <CreditCard className="h-6 w-6" />,
      variant: "secondary" as const,
    },
    {
      title: "Total Users",
      value: loading ? "..." : stats.totalUsers.toString(),
      icon: <Users className="h-6 w-6" />,
      variant: "default" as const,
    },
    {
      title: "Pending Issues",
      value: loading ? "..." : stats.pendingIssues.toString(),
      icon: <AlertTriangle className="h-6 w-6" />,
      variant: "default" as const,
    },
  ];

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
          {statCards.map((stat) => (
            <StatCard key={stat.title} {...stat} />
          ))}
        </div>

        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {loading ? (
              <div className="card-elevated p-8 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <RecentActivity activities={activities} />
            )}
          </div>
          <div>
            <QuickActions actions={quickActions} />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
