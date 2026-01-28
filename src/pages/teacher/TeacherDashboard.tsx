import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  BookOpen,
  ClipboardCheck,
  Clock,
  CheckSquare,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface DashboardStats {
  myClasses: number;
  totalStudents: number;
  todayAttendance: string;
  pendingTasks: number;
}

interface Activity {
  id: string;
  title: string;
  description: string;
  time: string;
  type: "success" | "info" | "warning" | "error";
}

interface ClassSchedule {
  id: string;
  time: string;
  class: string;
  subject: string;
  room: string;
}

interface ClassWithStudents {
  id: string;
  name: string;
  gradeLevel: string;
  studentCount: number;
}

export default function TeacherDashboard() {
  const navigate = useNavigate();
  const { user, schoolId } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    myClasses: 0,
    totalStudents: 0,
    todayAttendance: "0%",
    pendingTasks: 0,
  });
  const [activities, setActivities] = useState<Activity[]>([]);
  const [todayClasses, setTodayClasses] = useState<ClassSchedule[]>([]);
  const [myClasses, setMyClasses] = useState<ClassWithStudents[]>([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("Teacher");
  const [schoolName, setSchoolName] = useState("Your School");
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchDashboardData = useCallback(async () => {
    if (!user || !schoolId) {
      setLoading(false);
      return;
    }
    
    setLoading(true);

    // Fetch user profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", user.id)
      .single();

    if (profile) {
      setUserName(profile.full_name);
    }

    // Fetch school name
    const { data: school } = await supabase
      .from("schools")
      .select("name")
      .eq("id", schoolId)
      .single();

    if (school) {
      setSchoolName(school.name);
    }

    // First get the teacher record for this user
    const { data: teacherData } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", user.id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (!teacherData) {
      // User is not a teacher in this school
      setLoading(false);
      return;
    }

    const teacherId = teacherData.id;

    // Fetch classes assigned to this teacher (via classes.teacher_id or class_teachers)
    const { data: directClasses } = await supabase
      .from("classes")
      .select("id, name, grade_level")
      .eq("teacher_id", teacherId);

    const { data: assignedClasses } = await supabase
      .from("class_teachers")
      .select("class_id, classes(id, name, grade_level)")
      .eq("teacher_id", teacherId);

    // Merge classes from both sources
    const allClassIds = new Set<string>();
    const classesMap = new Map<string, { id: string; name: string; grade_level: string }>();

    directClasses?.forEach(c => {
      allClassIds.add(c.id);
      classesMap.set(c.id, c);
    });

    assignedClasses?.forEach(ac => {
      const classData = ac.classes as any;
      if (classData) {
        allClassIds.add(classData.id);
        classesMap.set(classData.id, classData);
      }
    });

    const classIds = Array.from(allClassIds);

    // Fetch student counts for each class
    const classesWithStudents: ClassWithStudents[] = [];
    let totalStudents = 0;

    for (const classId of classIds) {
      const classInfo = classesMap.get(classId);
      if (classInfo) {
        const { count } = await supabase
          .from("students")
          .select("*", { count: "exact", head: true })
          .eq("class_id", classId)
          .eq("status", "active");
        
        const studentCount = count || 0;
        totalStudents += studentCount;
        
        classesWithStudents.push({
          id: classInfo.id,
          name: classInfo.name,
          gradeLevel: classInfo.grade_level,
          studentCount,
        });
      }
    }

    setMyClasses(classesWithStudents);

    // Calculate today's attendance rate
    const today = new Date().toISOString().split('T')[0];
    let attendanceRate = "N/A";
    
    if (classIds.length > 0) {
      const { data: attendance } = await supabase
        .from("attendance")
        .select("status")
        .in("class_id", classIds)
        .eq("date", today);

      if (attendance && attendance.length > 0) {
        const present = attendance.filter(a => a.status === "present" || a.status === "late").length;
        attendanceRate = `${Math.round((present / attendance.length) * 100)}%`;
      }
    }

    // Count pending scheme books (weeks without entries)
    const { count: schemeCount } = await supabase
      .from("scheme_books")
      .select("*", { count: "exact", head: true })
      .eq("teacher_id", teacherId);

    setStats({
      myClasses: classIds.length,
      totalStudents,
      todayAttendance: attendanceRate,
      pendingTasks: Math.max(0, classIds.length - (schemeCount || 0)),
    });

    // Fetch today's timetable
    const dayOfWeek = new Date().getDay();
    const { data: timetable } = await supabase
      .from("timetable")
      .select("id, subject, start_time, room, class_id")
      .eq("teacher_id", teacherId)
      .eq("day_of_week", dayOfWeek)
      .order("start_time");

    if (timetable && timetable.length > 0) {
      const scheduleItems: ClassSchedule[] = timetable.map((t) => {
        const classInfo = classesMap.get(t.class_id);
        return {
          id: t.id,
          time: t.start_time.slice(0, 5),
          class: classInfo ? `${classInfo.grade_level}` : "Unknown",
          subject: t.subject,
          room: t.room || "TBA",
        };
      });

      setTodayClasses(scheduleItems);
    }

    // Recent activity from attendance and schemes
    const activityItems: Activity[] = [];

    const { data: recentAttendance } = await supabase
      .from("attendance")
      .select("id, date, class_id, created_at")
      .eq("marked_by", user.id)
      .order("created_at", { ascending: false })
      .limit(3);

    if (recentAttendance) {
      recentAttendance.forEach((att) => {
        activityItems.push({
          id: att.id,
          title: "Attendance marked",
          description: `Date: ${att.date}`,
          time: formatTimeAgo(new Date(att.created_at)),
          type: "success",
        });
      });
    }

    const { data: recentSchemes } = await supabase
      .from("scheme_books")
      .select("id, topic, week_number, created_at")
      .eq("teacher_id", teacherId)
      .order("created_at", { ascending: false })
      .limit(2);

    if (recentSchemes) {
      recentSchemes.forEach((scheme) => {
        activityItems.push({
          id: scheme.id,
          title: "Scheme updated",
          description: `Week ${scheme.week_number}: ${scheme.topic}`,
          time: formatTimeAgo(new Date(scheme.created_at)),
          type: "info",
        });
      });
    }

    setActivities(activityItems.slice(0, 4));
    setLastUpdated(new Date());
    setLoading(false);
  }, [user, schoolId]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Set up real-time subscriptions
  useEffect(() => {
    if (!user || !schoolId) return;

    const channel = supabase
      .channel('teacher-dashboard-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'students',
        },
        () => {
          fetchDashboardData();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'attendance',
        },
        () => {
          fetchDashboardData();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'classes',
        },
        () => {
          fetchDashboardData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, schoolId, fetchDashboardData]);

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
      label: "Mark Attendance", 
      icon: <CheckSquare />, 
      variant: "primary" as const,
      onClick: () => navigate("/teacher/register"),
    },
    { 
      id: "2", 
      label: "Update Scheme", 
      icon: <FileText />,
      onClick: () => navigate("/teacher/schemes"),
    },
    { 
      id: "3", 
      label: "My Classes", 
      icon: <BookOpen />,
      onClick: () => navigate("/teacher/classes"),
    },
    { 
      id: "4", 
      label: "View Students", 
      icon: <Users />,
      onClick: () => navigate("/teacher/classes"),
    },
  ];

  const statCards = [
    {
      title: "My Classes",
      value: loading ? "..." : stats.myClasses.toString(),
      icon: <BookOpen className="h-6 w-6" />,
      variant: "primary" as const,
    },
    {
      title: "Total Students",
      value: loading ? "..." : stats.totalStudents.toString(),
      icon: <Users className="h-6 w-6" />,
      variant: "secondary" as const,
    },
    {
      title: "Today's Attendance",
      value: loading ? "..." : stats.todayAttendance,
      icon: <ClipboardCheck className="h-6 w-6" />,
      variant: "default" as const,
    },
    {
      title: "Pending Tasks",
      value: loading ? "..." : stats.pendingTasks.toString(),
      icon: <Clock className="h-6 w-6" />,
      variant: "default" as const,
    },
  ];

  return (
    <DashboardLayout
      role="teacher"
      schoolName={schoolName}
      userName={userName}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Good morning, {userName}!</h1>
            <p className="text-muted-foreground mt-1">
              {todayClasses.length > 0 
                ? `You have ${todayClasses.length} class${todayClasses.length > 1 ? 'es' : ''} scheduled for today.`
                : "No classes scheduled for today."
              }
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline" className="gap-1">
              <RefreshCw className="h-3 w-3" />
              Live
            </Badge>
            <span>Updated {formatTimeAgo(lastUpdated)}</span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat) => (
            <StatCard key={stat.title} {...stat} />
          ))}
        </div>

        {/* My Classes with Student Counts */}
        {myClasses.length > 0 && (
          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="font-display flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                My Classes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {myClasses.map((cls) => (
                  <div
                    key={cls.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                    onClick={() => navigate("/teacher/classes")}
                  >
                    <div>
                      <p className="font-medium">{cls.gradeLevel}</p>
                      <p className="text-sm text-muted-foreground">{cls.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-primary">{cls.studentCount}</p>
                      <p className="text-xs text-muted-foreground">students</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Today's Schedule */}
          <div className="lg:col-span-2">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle className="font-display">Today's Schedule</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : todayClasses.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <BookOpen className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No classes scheduled for today</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {todayClasses.map((item) => (
                      <div
                        key={item.id}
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
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => navigate("/teacher/register")}
                        >
                          Mark Attendance
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <QuickActions actions={quickActions} />
            {!loading && activities.length > 0 && (
              <RecentActivity activities={activities} />
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
