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
  AlertTriangle,
  Monitor,
  Plus,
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

  // Colors from the template
  const teal = "#1A5E63";
  const gold = "#C4A24C";
  const goldLight = "#D4B85C";

  return (
    <DashboardLayout
      role="admin"
      schoolName={schoolName}
      userName="School Admin"
    >
      <div className="space-y-5">
        {/* Header */}
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Welcome back! Here's what's happening at your school today.
          </p>
        </div>

        {/* Top Row: Subscription, SMS Quota, Invite Code */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Subscription Status - Dark Teal */}
          <Card className="border-0 shadow-md overflow-hidden" style={{ background: teal }}>
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
                  <Monitor className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-white">Subscription Status</p>
                  <Badge className="mt-1.5 bg-white text-foreground hover:bg-white/90 font-semibold">
                    {subscription.status.charAt(0).toUpperCase() + subscription.status.slice(1)}
                  </Badge>
                  {subscription.expiresAt && (
                    <p className="text-xs mt-1.5" style={{ color: "rgba(255,255,255,0.7)" }}>
                      {isPast(subscription.expiresAt)
                        ? `Expired on ${format(subscription.expiresAt, "MMM d, yyyy")}`
                        : `Expires ${format(subscription.expiresAt, "MMM d, yyyy")}`}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* SMS Quota */}
          <Card className="border border-border shadow-md">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: `${teal}15` }}>
                  <MessageSquare className="h-5 w-5" style={{ color: teal }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">SMS Quota</p>
                  <p className="text-base font-bold text-foreground mt-1">
                    {subscription.smsRemaining} <span className="text-sm font-normal text-muted-foreground">sms remaining</span>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* School Invite Code */}
          <Card className="border border-border shadow-md">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: `${teal}15` }}>
                  <Key className="h-5 w-5" style={{ color: teal }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">School Invite Code</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex items-center gap-1.5 border border-border rounded-md px-3 py-1">
                      <Key className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-mono font-bold text-sm text-foreground">{inviteCode || "—"}</span>
                    </div>
                    {inviteCode && (
                      <button onClick={copyInviteCode} className="p-1.5 rounded hover:bg-muted transition-colors">
                        <Copy className="h-4 w-4 text-muted-foreground" />
                      </button>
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
          <Card className="border border-border shadow-md">
            <CardContent className="p-5">
              <p className="text-sm font-bold mb-3" style={{ color: teal }}>Total Students</p>
              <div className="flex items-center justify-between">
                <div className="border border-border rounded-lg px-4 py-2">
                  <span className="text-2xl font-bold text-foreground">
                    {loading ? "..." : stats.totalStudents}
                  </span>
                </div>
                <Users className="h-8 w-8" style={{ color: `${teal}80` }} />
              </div>
            </CardContent>
          </Card>

          {/* Total Teachers */}
          <Card className="border border-border shadow-md">
            <CardContent className="p-5">
              <p className="text-sm font-bold mb-3" style={{ color: teal }}>Total Teachers</p>
              <div className="flex items-center justify-between">
                <div className="border border-border rounded-lg px-4 py-2">
                  <span className="text-2xl font-bold text-foreground">
                    {loading ? "..." : stats.totalTeachers}
                  </span>
                </div>
                <GraduationCap className="h-8 w-8" style={{ color: `${teal}80` }} />
              </div>
            </CardContent>
          </Card>

          {/* Active Classes */}
          <Card className="border border-border shadow-md">
            <CardContent className="p-5">
              <p className="text-sm font-bold mb-3" style={{ color: teal }}>Active Classes</p>
              <div className="flex items-center justify-between">
                <div className="border border-border rounded-lg px-4 py-2">
                  <span className="text-2xl font-bold text-foreground">
                    {loading ? "..." : stats.activeClasses}
                  </span>
                </div>
                <BookOpen className="h-8 w-8" style={{ color: `${teal}80` }} />
              </div>
            </CardContent>
          </Card>

          {/* Fees Collected - Gold */}
          <Card className="border-0 shadow-md" style={{ background: `linear-gradient(135deg, ${gold}, ${goldLight})` }}>
            <CardContent className="p-5">
              <p className="text-sm font-bold text-white mb-3">Fees Collected</p>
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
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {loading ? (
              <Card className="border border-border shadow-md">
                <CardContent className="p-8 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </CardContent>
              </Card>
            ) : (
              <RecentActivity activities={activities} />
            )}
          </div>
          <div>
            <Card className="border border-border shadow-md">
              <CardContent className="p-6">
                <h3 className="font-display text-lg font-semibold mb-4 text-center text-foreground">Quick Action</h3>
                <div className="space-y-3">
                  {/* Add Student - Gold */}
                  <Button
                    className="w-full justify-start gap-3 h-12 text-sm font-semibold text-white border-0"
                    style={{ background: `linear-gradient(135deg, ${gold}, ${goldLight})` }}
                    onClick={() => navigate("/admin/students")}
                  >
                    <Plus className="h-5 w-5" />
                    Add Student
                  </Button>
                  {/* Send SMS - Teal */}
                  <Button
                    className="w-full justify-start gap-3 h-12 text-sm font-semibold text-white border-0"
                    style={{ background: teal }}
                    onClick={() => navigate("/admin/communication")}
                  >
                    <MessageSquare className="h-5 w-5" />
                    Send SMS
                  </Button>
                  {/* Record Payment - Outline */}
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-3 h-12 text-sm font-semibold"
                    onClick={() => navigate("/admin/finances")}
                  >
                    <Receipt className="h-5 w-5" />
                    Record Payment
                  </Button>
                  {/* Manage Class - Outline */}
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
