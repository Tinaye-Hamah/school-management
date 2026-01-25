import { useState, useEffect } from "react";
import { Check, X, Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface PendingUser {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  requested_role: "admin" | "teacher";
  status: string;
  created_at: string;
}

export function PendingUsersSection() {
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<PendingUser | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  
  const { user, schoolId } = useAuth();
  const { toast } = useToast();

  const fetchPendingUsers = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    const { data, error } = await supabase
      .from("pending_users")
      .select("*")
      .eq("school_id", schoolId)
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (!error && data) {
      setPendingUsers(data as PendingUser[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPendingUsers();
  }, [schoolId]);

  const handleApprove = async (pendingUser: PendingUser) => {
    setProcessingId(pendingUser.id);
    
    try {
      // Create the user role
      const { error: roleError } = await supabase
        .from("user_roles")
        .insert({
          user_id: pendingUser.user_id,
          role: pendingUser.requested_role,
          school_id: schoolId,
        });

      if (roleError) throw roleError;

      // Update pending_users status
      const { error: updateError } = await supabase
        .from("pending_users")
        .update({
          status: "approved",
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", pendingUser.id);

      if (updateError) throw updateError;

      // If approving a teacher, also create a teacher record
      if (pendingUser.requested_role === "teacher") {
        const { error: teacherError } = await supabase
          .from("teachers")
          .insert({
            user_id: pendingUser.user_id,
            school_id: schoolId,
          });

        if (teacherError) {
          console.error("Teacher record creation error:", teacherError);
        }
      }

      toast({
        title: "User approved",
        description: `${pendingUser.full_name} has been approved as ${pendingUser.requested_role}.`,
      });

      fetchPendingUsers();
    } catch (error) {
      console.error("Approval error:", error);
      toast({
        title: "Approval failed",
        description: "There was an error approving this user.",
        variant: "destructive",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const openRejectDialog = (pendingUser: PendingUser) => {
    setSelectedUser(pendingUser);
    setRejectionReason("");
    setRejectDialogOpen(true);
  };

  const handleReject = async () => {
    if (!selectedUser) return;
    
    setProcessingId(selectedUser.id);
    
    try {
      const { error } = await supabase
        .from("pending_users")
        .update({
          status: "rejected",
          rejection_reason: rejectionReason || "No reason provided",
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", selectedUser.id);

      if (error) throw error;

      toast({
        title: "User rejected",
        description: `${selectedUser.full_name}'s registration has been rejected.`,
      });

      setRejectDialogOpen(false);
      fetchPendingUsers();
    } catch (error) {
      console.error("Rejection error:", error);
      toast({
        title: "Rejection failed",
        description: "There was an error rejecting this user.",
        variant: "destructive",
      });
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (pendingUsers.length === 0) {
    return null;
  }

  return (
    <>
      <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <UserPlus className="h-5 w-5" />
            Pending Registrations ({pendingUsers.length})
          </CardTitle>
          <CardDescription>
            Review and approve new user registrations for your school
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {pendingUsers.map((pendingUser) => (
              <div
                key={pendingUser.id}
                className="flex items-center justify-between p-4 bg-background rounded-lg border"
              >
                <div className="space-y-1">
                  <p className="font-medium">{pendingUser.full_name}</p>
                  <p className="text-sm text-muted-foreground">{pendingUser.email}</p>
                  <Badge variant="outline" className="capitalize">
                    {pendingUser.requested_role}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-green-600 border-green-600 hover:bg-green-50"
                    onClick={() => handleApprove(pendingUser)}
                    disabled={processingId === pendingUser.id}
                  >
                    {processingId === pendingUser.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Check className="h-4 w-4 mr-1" />
                        Approve
                      </>
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600 border-red-600 hover:bg-red-50"
                    onClick={() => openRejectDialog(pendingUser)}
                    disabled={processingId === pendingUser.id}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Registration</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject {selectedUser?.full_name}'s registration?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reason">Reason (optional)</Label>
            <Textarea
              id="reason"
              placeholder="Provide a reason for rejection..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={processingId !== null}
            >
              {processingId ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
