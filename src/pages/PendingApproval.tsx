import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, Mail, ArrowLeft, RefreshCw, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface PendingRegistration {
  id: string;
  status: string;
  requested_role: string;
  rejection_reason: string | null;
  created_at: string;
}

export default function PendingApproval() {
  const { user, signOut, isSuperuser, isAdmin, isTeacher, loading: authLoading } = useAuth();
  const [registration, setRegistration] = useState<PendingRegistration | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Redirect if user now has a role (was approved)
  useEffect(() => {
    if (!authLoading) {
      if (isSuperuser) {
        navigate("/superuser", { replace: true });
      } else if (isAdmin) {
        navigate("/admin", { replace: true });
      } else if (isTeacher) {
        navigate("/teacher", { replace: true });
      }
    }
  }, [authLoading, isSuperuser, isAdmin, isTeacher, navigate]);

  const fetchRegistration = async () => {
    if (!user) return;
    
    setLoading(true);
    const { data, error } = await supabase
      .from("pending_users")
      .select("id, status, requested_role, rejection_reason, created_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!error && data) {
      setRegistration(data);
      
      // If approved, re-fetch user roles by signing out and back in
      if (data.status === "approved") {
        toast({
          title: "Registration approved!",
          description: "Please sign in again to access your dashboard.",
        });
        // Sign out so user can sign in fresh with new roles
        await signOut();
        navigate("/auth", { replace: true });
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user && !authLoading) {
      fetchRegistration();
    }
  }, [user, authLoading]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  const handleCheckStatus = async () => {
    await fetchRegistration();
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-muted/20 to-background p-8">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30">
          <Clock className="h-10 w-10 text-amber-600" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold">Registration Pending</h1>
          <p className="text-muted-foreground">
            Your account is awaiting approval from a school administrator.
          </p>
        </div>

        {registration && (
          <div className="bg-card border rounded-lg p-6 text-left space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Status</span>
              <span className={`text-sm font-medium px-2 py-1 rounded ${
                registration.status === "pending" 
                  ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                  : registration.status === "rejected"
                  ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                  : "bg-green-100 text-green-700"
              }`}>
                {registration.status.charAt(0).toUpperCase() + registration.status.slice(1)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Requested Role</span>
              <span className="text-sm font-medium capitalize">{registration.requested_role}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Submitted</span>
              <span className="text-sm font-medium">
                {new Date(registration.created_at).toLocaleDateString()}
              </span>
            </div>
            {registration.rejection_reason && (
              <div className="pt-2 border-t">
                <p className="text-sm text-muted-foreground mb-1">Rejection Reason</p>
                <p className="text-sm text-red-600 dark:text-red-400">
                  {registration.rejection_reason}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3">
          <Button
            variant="outline"
            className="w-full"
            onClick={handleCheckStatus}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Check Status
          </Button>
          
          <Button
            variant="ghost"
            className="w-full"
            onClick={handleSignOut}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>

        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Mail className="h-4 w-4" />
          <span>You'll receive an email once approved</span>
        </div>
      </div>
    </div>
  );
}
