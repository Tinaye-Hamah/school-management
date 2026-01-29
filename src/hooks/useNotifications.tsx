import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Notification {
  id: string;
  type: "announcement" | "message" | "alert";
  title: string;
  content: string;
  created_at: string;
  read: boolean;
}

export function useNotifications() {
  const { user, schoolId, isSuperuser, isAdmin, isTeacher } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasViewed, setHasViewed] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    const notificationsList: Notification[] = [];

    // For teachers - fetch admin messages (teacher_messages)
    if (isTeacher && schoolId) {
      const { data: teacherMessages } = await supabase
        .from("teacher_messages")
        .select("id, title, content, created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(10);

      if (teacherMessages) {
        teacherMessages.forEach((msg) => {
          notificationsList.push({
            id: msg.id,
            type: "message",
            title: msg.title,
            content: msg.content,
            created_at: msg.created_at,
            read: false,
          });
        });
      }
    }

    // For admins - fetch school announcements and pending items
    if (isAdmin && schoolId) {
      // Pending users count
      const { count: pendingCount } = await supabase
        .from("pending_users")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId)
        .eq("status", "pending");

      if (pendingCount && pendingCount > 0) {
        notificationsList.push({
          id: "pending-users",
          type: "alert",
          title: "Pending Approvals",
          content: `${pendingCount} user(s) awaiting approval`,
          created_at: new Date().toISOString(),
          read: false,
        });
      }

      // Check subscription expiry
      const { data: school } = await supabase
        .from("schools")
        .select("subscription_expires_at, sms_quota, sms_used")
        .eq("id", schoolId)
        .single();

      if (school?.subscription_expires_at) {
        const expiryDate = new Date(school.subscription_expires_at);
        const daysLeft = Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        
        if (daysLeft <= 7 && daysLeft > 0) {
          notificationsList.push({
            id: "subscription-expiry",
            type: "alert",
            title: "Subscription Expiring",
            content: `Your subscription expires in ${daysLeft} day(s)`,
            created_at: new Date().toISOString(),
            read: false,
          });
        }
      }

      // Low SMS quota warning
      if (school && school.sms_quota && school.sms_used !== null) {
        const remaining = school.sms_quota - school.sms_used;
        if (remaining <= 10 && remaining > 0) {
          notificationsList.push({
            id: "low-sms",
            type: "alert",
            title: "Low SMS Quota",
            content: `Only ${remaining} SMS remaining`,
            created_at: new Date().toISOString(),
            read: false,
          });
        }
      }
    }

    // For superusers - pending users across all schools
    if (isSuperuser) {
      const { count: pendingCount } = await supabase
        .from("pending_users")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending");

      if (pendingCount && pendingCount > 0) {
        notificationsList.push({
          id: "global-pending-users",
          type: "alert",
          title: "Pending Approvals",
          content: `${pendingCount} user(s) awaiting approval`,
          created_at: new Date().toISOString(),
          read: false,
        });
      }

      // Schools with expired subscriptions
      const { count: expiredCount } = await supabase
        .from("schools")
        .select("*", { count: "exact", head: true })
        .eq("subscription_status", "expired");

      if (expiredCount && expiredCount > 0) {
        notificationsList.push({
          id: "expired-subscriptions",
          type: "alert",
          title: "Expired Subscriptions",
          content: `${expiredCount} school(s) have expired subscriptions`,
          created_at: new Date().toISOString(),
          read: false,
        });
      }
    }

    setNotifications(notificationsList);
    // Only show unread count if user hasn't viewed notifications yet in this session
    setUnreadCount(hasViewed ? 0 : notificationsList.length);
    setLoading(false);
  }, [user, schoolId, isSuperuser, isAdmin, isTeacher, hasViewed]);

  // Function to mark notifications as viewed
  const markAsViewed = useCallback(() => {
    setHasViewed(true);
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    fetchNotifications();

    // Set up realtime subscription for new notifications
    if (!user || !schoolId) return;

    const channel = supabase
      .channel("notifications")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "teacher_messages",
          filter: `school_id=eq.${schoolId}`,
        },
        () => {
          setHasViewed(false); // Reset viewed state on new notification
          fetchNotifications();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "pending_users",
        },
        () => {
          setHasViewed(false); // Reset viewed state on new notification
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchNotifications, user, schoolId]);

  return { notifications, unreadCount, loading, refetch: fetchNotifications, markAsViewed };
}
