import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { PendingUsersSection } from "@/components/admin/PendingUsersSection";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  GraduationCap,
  DollarSign,
  BookOpen,
  UserPlus,
  MessageSquare,
  Receipt,
  Loader2,
  Copy,
  Key,
  Calendar,
  AlertTriangle,
  Monitor,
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

      const { count: studentsCount } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId)
        .eq("status", "active");

      const { count: teachersCount } = await supabase
        .from("teachers")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId)
        .eq("status", "active");

      const { data: payments } = await supabase
        .from("payments")
        .select("amount")
        .eq("school_id", schoolId)
        .eq("status", "paid");

      const totalFees = payments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;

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

      const { data: recentStudents } = await supabase
        .from("students")
        .select("id, first_name, last_name, created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(3);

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

  return (
    <DashboardLayout
      role="admin"
      schoolName={schoolName}
      userName="School Admin"
    >
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Welcome back! Here's what's happening at your school today.
          </p>
        </div>

        {/* Top Row: Subscription, SMS Quota, Invite Code */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Subscription Status */}
          <Card className="border-2 border-primary/30 bg-primary/5 shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Monitor className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Subscription Status</p>
                  <Badge
                    variant={
                      subscription.status === "active" ? "default" :
                      subscription.status === "trial" ? "secondary" :
                      "destructive"
                    }
                    className="mt-1"
                  >
                    {subscription.status.charAt(0).toUpperCase() + subscription.status.slice(1)}
                  </Badge>
                  {subscription.expiresAt && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {isPast(subscription.expiresAt)
                        ? `Expired on ${format(subscription.expiresAt, "MMM d, yyyy")}`
                        : `Expires ${format(subscription.expiresAt, "MMM d, yyyy")}`}
                    </p>
                  )}
                </div>
                {subscription.daysRemaining !== null && subscription.daysRemaining <= 0 && (
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                )}
              </div>
            </CardContent>
          </Card>

          {/* SMS Quota */}
          <Card className="border border-border shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <MessageSquare className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">SMS Quota</p>
                  <p className="text-lg font-bold text-foreground mt-1">
                    {subscription.smsRemaining} <span className="text-sm font-normal text-muted-foreground">sms remaining</span>
                  </p>
                </div>
                {subscription.smsRemaining === 0 && (
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                )}
              </div>
            </CardContent>
          </Card>

          {/* Invite Code */}
          <Card className="border border-border shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Key className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">School Invite Code</p>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex items-center gap-1.5 bg-muted rounded-md px-3 py-1.5">
                      <Key className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-mono font-bold text-sm text-foreground">{inviteCode || "—"}</span>
                    </div>
                    {inviteCode && (
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={copyInviteCode}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Pending Users Section */}
        <PendingUsersSection />

        {/* Stats Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Students */}
          <Card className="border border-border shadow-sm">
            <CardContent className="p-5">
              <p className="text-sm font-semibold text-primary mb-2">Total Students</p>
              <div className="flex items-center justify-between">
                <div className="bg-muted rounded-lg px-4 py-2">
                  <span className="text-2xl font-bold text-foreground">
                    {loading ? "..." : stats.totalStudents}
                  </span>
                </div>
                <Users className="h-8 w-8 text-primary/60" />
              </div>
            </CardContent>
          </Card>

          {/* Total Teachers */}
          <Card className="border border-border shadow-sm">
            <CardContent className="p-5">
              <p className="text-sm font-semibold text-primary mb-2">Total Teachers</p>
              <div className="flex items-center justify-between">
                <div className="bg-muted rounded-lg px-4 py-2">
                  <span className="text-2xl font-bold text-foreground">
                    {loading ? "..." : stats.totalTeachers}
                  </span>
                </div>
                <GraduationCap className="h-8 w-8 text-primary/60" />
              </div>
            </CardContent>
          </Card>

          {/* Active Classes */}
          <Card className="border border-border shadow-sm">
            <CardContent className="p-5">
              <p className="text-sm font-semibold text-primary mb-2">Active Classes</p>
              <div className="flex items-center justify-between">
                <div className="bg-muted rounded-lg px-4 py-2">
                  <span className="text-2xl font-bold text-foreground">
                    {loading ? "..." : stats.activeClasses}
                  </span>
                </div>
                <BookOpen className="h-8 w-8 text-primary/60" />
              </div>
            </CardContent>
          </Card>

          {/* Fees Collected - Gold/Amber */}
          <Card className="border-0 shadow-sm" style={{ background: "linear-gradient(135deg, hsl(38 92% 50%), hsl(43 96% 56%))" }}>
            <CardContent className="p-5">
              <p className="text-sm font-semibold text-white/90 mb-2">Fees Collected</p>
              <div className="flex items-center justify-between">
                <div className="bg-white/20 rounded-lg px-4 py-2">
                  <span className="text-2xl font-bold text-white">
                    {loading ? "..." : `US$${stats.feesCollected.toLocaleString()}`}
                  </span>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/25">
                  <DollarSign className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Bottom: Recent Activity + Quick Actions */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {loading ? (
              <Card className="border border-border shadow-sm">
                <CardContent className="p-8 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </CardContent>
              </Card>
            ) : (
              <RecentActivity activities={activities} />
            )}
          </div>
          <div>
            <Card className="border border-border shadow-sm">
              <CardContent className="p-6">
                <h3 className="font-display text-lg font-semibold mb-4 text-center">Quick Action</h3>
                <div className="space-y-3">
                  <Button
                    className="w-full justify-start gap-3 h-12 text-sm font-semibold text-white"
                    style={{ background: "linear-gradient(135deg, hsl(38 92% 50%), hsl(43 96% 56%))" }}
                    onClick={() => navigate("/admin/students")}
                  >
                    <UserPlus className="h-5 w-5" />
                    Add Student
                  </Button>
                  <Button
                    className="w-full justify-start gap-3 h-12 text-sm font-semibold text-white bg-primary hover:bg-primary/90"
                    onClick={() => navigate("/admin/communication")}
                  >
                    <MessageSquare className="h-5 w-5" />
                    Send SMS
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-3 h-12 text-sm font-semibold"
                    onClick={() => navigate("/admin/finances")}
                  >
                    <Receipt className="h-5 w-5" />
                    Record Payment
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-3 h-12 text-sm font-semibold"
                    onClick={() => navigate("/admin/classes")}
                  >
                    <BookOpen className="h-5 w-5" />
                    Manage Class
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
