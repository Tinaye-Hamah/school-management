import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { PendingUsersSection } from "@/components/admin/PendingUsersSection";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  GraduationCap,
  DollarSign,
  BookOpen,
  UserPlus,
  MessageSquare,
  Receipt,
  ClipboardList,
  Loader2,
  Copy,
  Key,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { format, differenceInDays, isPast } from "date-fns";

interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  feesCollected: number;
  activeClasses: number;
}

interface Activity {
  id: string;
  title: string;
  description: string;
  time: string;
  type: "success" | "info" | "warning" | "error";
}

interface SubscriptionInfo {
  status: string;
  expiresAt: Date | null;
  daysRemaining: number | null;
  smsQuota: number;
  smsUsed: number;
  smsRemaining: number;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { schoolId, user } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    totalTeachers: 0,
    feesCollected: 0,
    activeClasses: 0,
  });
  const [activities, setActivities] = useState<Activity[]>([]);
  const [schoolName, setSchoolName] = useState("Your School");
  const [inviteCode, setInviteCode] = useState("");
  const [subscription, setSubscription] = useState<SubscriptionInfo>({
    status: "trial",
    expiresAt: null,
    daysRemaining: null,
    smsQuota: 100,
    smsUsed: 0,
    smsRemaining: 100,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!schoolId) {
        setLoading(false);
        return;
      }
      
      setLoading(true);

      // Fetch school name, invite code, subscription, and SMS info
      const { data: schoolData } = await supabase
        .from("schools")
        .select("name, invite_code, subscription_status, subscription_expires_at, sms_quota, sms_used")
        .eq("id", schoolId)
        .single();

      if (schoolData) {
        setSchoolName(schoolData.name);
        setInviteCode(schoolData.invite_code || "");
        
        const expiresAt = schoolData.subscription_expires_at 
          ? new Date(schoolData.subscription_expires_at) 
          : null;
        const daysRemaining = expiresAt 
          ? differenceInDays(expiresAt, new Date())
          : null;
        const smsQuota = schoolData.sms_quota || 100;
        const smsUsed = schoolData.sms_used || 0;
        
        setSubscription({
          status: schoolData.subscription_status || "trial",
          expiresAt,
          daysRemaining,
          smsQuota,
          smsUsed,
          smsRemaining: Math.max(0, smsQuota - smsUsed),
        });
      }

      // Fetch students count
      const { count: studentsCount } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId)
        .eq("status", "active");

      // Fetch teachers count
      const { count: teachersCount } = await supabase
        .from("teachers")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId)
        .eq("status", "active");

      // Fetch total fees collected
      const { data: payments } = await supabase
        .from("payments")
        .select("amount")
        .eq("school_id", schoolId)
        .eq("status", "paid");

      const totalFees = payments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;

      // Fetch active classes count
      const { count: classesCount } = await supabase
        .from("classes")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId);

      setStats({
        totalStudents: studentsCount || 0,
        totalTeachers: teachersCount || 0,
        feesCollected: totalFees,
        activeClasses: classesCount || 0,
      });

      // Fetch recent students for activity
      const { data: recentStudents } = await supabase
        .from("students")
        .select("id, first_name, last_name, created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(3);

      // Fetch recent payments
      const { data: recentPayments } = await supabase
        .from("payments")
        .select("id, amount, created_at, student_id")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(2);

      const activityItems: Activity[] = [];

      if (recentStudents) {
        recentStudents.forEach((student) => {
          activityItems.push({
            id: student.id,
            title: "Student enrolled",
            description: `${student.first_name} ${student.last_name}`,
            time: formatTimeAgo(new Date(student.created_at)),
            type: "success",
          });
        });
      }

      if (recentPayments) {
        recentPayments.forEach((payment) => {
          activityItems.push({
            id: payment.id,
            title: "Payment received",
            description: `US$${Number(payment.amount).toFixed(2)}`,
            time: formatTimeAgo(new Date(payment.created_at)),
            type: "info",
          });
        });
      }

      // Sort by time
      activityItems.sort((a, b) => {
        return 0; // Already sorted from queries
      });

      setActivities(activityItems.slice(0, 5));
      setLoading(false);
    };

    fetchDashboardData();
  }, [schoolId]);

  const formatTimeAgo = (date: Date) => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    return `${Math.floor(seconds / 86400)} days ago`;
  };

  const copyInviteCode = () => {
    navigator.clipboard.writeText(inviteCode);
    toast({
      title: "Invite code copied!",
      description: "Share this code with teachers to let them register.",
    });
  };

  const quickActions = [
    { 
      id: "1", 
      label: "Add Student", 
      icon: <UserPlus />, 
      variant: "primary" as const,
      onClick: () => navigate("/admin/students"),
    },
    { 
      id: "2", 
      label: "Send SMS", 
      icon: <MessageSquare />,
      onClick: () => navigate("/admin/communication"),
    },
    { 
      id: "3", 
      label: "Record Payment", 
      icon: <Receipt />,
      onClick: () => navigate("/admin/finances"),
    },
    { 
      id: "4", 
      label: "Manage Classes", 
      icon: <BookOpen />,
      onClick: () => navigate("/admin/classes"),
    },
  ];

  const statCards = [
    {
      title: "Total Students",
      value: loading ? "..." : stats.totalStudents.toString(),
      icon: <Users className="h-6 w-6" />,
      variant: "primary" as const,
    },
    {
      title: "Teachers",
      value: loading ? "..." : stats.totalTeachers.toString(),
      icon: <GraduationCap className="h-6 w-6" />,
      variant: "secondary" as const,
    },
    {
      title: "Fees Collected",
      value: loading ? "..." : `US$${stats.feesCollected.toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6" />,
      variant: "accent" as const,
    },
    {
      title: "Active Classes",
      value: loading ? "..." : stats.activeClasses.toString(),
      icon: <BookOpen className="h-6 w-6" />,
      variant: "default" as const,
    },
  ];

  return (
    <DashboardLayout
      role="admin"
      schoolName={schoolName}
      userName="School Admin"
    >
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">School Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Welcome back! Here's what's happening at your school today.
          </p>
        </div>

        {/* Subscription & SMS Status Cards */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Subscription Status */}
          <Card className={`${
            subscription.status === 'expired' || subscription.status === 'suspended' 
              ? 'border-destructive bg-destructive/5' 
              : subscription.daysRemaining !== null && subscription.daysRemaining <= 7
                ? 'border-warning bg-warning/5'
                : 'border-primary/20 bg-primary/5'
          }`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Subscription Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={
                      subscription.status === 'active' ? 'default' :
                      subscription.status === 'trial' ? 'secondary' :
                      'destructive'
                    }>
                      {subscription.status.charAt(0).toUpperCase() + subscription.status.slice(1)}
                    </Badge>
                  </div>
                  {subscription.expiresAt && (
                    <p className="text-sm text-muted-foreground">
                      {isPast(subscription.expiresAt) 
                        ? `Expired on ${format(subscription.expiresAt, 'MMM d, yyyy')}`
                        : `Expires ${format(subscription.expiresAt, 'MMM d, yyyy')}`
                      }
                    </p>
                  )}
                </div>
                {subscription.daysRemaining !== null && (
                  <div className="text-right">
                    {subscription.daysRemaining > 0 ? (
                      <>
                        <p className={`text-2xl font-bold ${
                          subscription.daysRemaining <= 7 ? 'text-warning' : 'text-primary'
                        }`}>
                          {subscription.daysRemaining}
                        </p>
                        <p className="text-xs text-muted-foreground">days left</p>
                      </>
                    ) : (
                      <div className="flex items-center gap-1 text-destructive">
                        <AlertTriangle className="h-5 w-5" />
                        <span className="font-medium">Expired</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* SMS Quota */}
          <Card className={`${
            subscription.smsRemaining === 0 
              ? 'border-destructive bg-destructive/5'
              : subscription.smsRemaining <= 10
                ? 'border-warning bg-warning/5'
                : 'border-primary/20 bg-primary/5'
          }`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                SMS Quota
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    {subscription.smsUsed} of {subscription.smsQuota} used
                  </span>
                  <Badge variant={
                    subscription.smsRemaining === 0 ? 'destructive' :
                    subscription.smsRemaining <= 10 ? 'secondary' : 'default'
                  }>
                    {subscription.smsRemaining} remaining
                  </Badge>
                </div>
                <Progress 
                  value={(subscription.smsUsed / subscription.smsQuota) * 100} 
                  className="h-2"
                />
                {subscription.smsRemaining === 0 && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    No SMS remaining. Contact support to add more.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Invite Code Card */}
        {inviteCode && (
          <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Key className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">School Invite Code</p>
                <p className="font-mono font-bold text-lg">{inviteCode}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={copyInviteCode}>
              <Copy className="h-4 w-4 mr-2" />
              Copy
            </Button>
          </div>
        )}

        {/* Pending Users Section */}
        <PendingUsersSection />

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
