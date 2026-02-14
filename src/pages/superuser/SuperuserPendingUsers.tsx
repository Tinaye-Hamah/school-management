import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, UserCheck, UserX, Loader2, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface PendingUser {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  requested_role: "admin" | "teacher" | "superuser" | "student" | "bursar";
  school_id: string | null;
  status: string;
  created_at: string;
  school_name?: string;
}

export default function SuperuserPendingUsers() {
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();
  const { user } = useAuth();

  const fetchPendingUsers = async () => {
    setLoading(true);
    
    // Fetch pending users with school info
    const { data, error } = await supabase
      .from("pending_users")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (error) {
      toast({
        title: "Error fetching pending users",
        description: error.message,
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    // Fetch school names
    const schoolIds = [...new Set(data?.map(u => u.school_id).filter(Boolean))];
    let schoolMap: Record<string, string> = {};
    
    if (schoolIds.length > 0) {
      const { data: schools } = await supabase
        .from("schools")
        .select("id, name")
        .in("id", schoolIds);
      
      if (schools) {
        schoolMap = Object.fromEntries(schools.map(s => [s.id, s.name]));
      }
    }

    const usersWithSchools = (data || []).map(u => ({
      ...u,
      school_name: u.school_id ? schoolMap[u.school_id] || "Unknown School" : "No School",
    }));

    setPendingUsers(usersWithSchools);
    setLoading(false);
  };

  useEffect(() => {
    fetchPendingUsers();
  }, []);

  const handleApprove = async (pendingUser: PendingUser) => {
    try {
      // Create user role
      const { error: roleError } = await supabase
        .from("user_roles")
        .insert({
          user_id: pendingUser.user_id,
          role: pendingUser.requested_role,
          school_id: pendingUser.school_id,
        });

      if (roleError) throw roleError;

      // If admin role, also create a teacher record if needed
      if (pendingUser.requested_role === "teacher" && pendingUser.school_id) {
        await supabase.from("teachers").insert({
          user_id: pendingUser.user_id,
          school_id: pendingUser.school_id,
        });
      }

      // Update pending status
      await supabase
        .from("pending_users")
        .update({ 
          status: "approved",
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", pendingUser.id);

      toast({ title: "User approved successfully" });
      fetchPendingUsers();
    } catch (error: any) {
      toast({
        title: "Error approving user",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleReject = async (pendingUser: PendingUser) => {
    try {
      await supabase
        .from("pending_users")
        .update({ 
          status: "rejected",
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", pendingUser.id);

      toast({ title: "User rejected" });
      fetchPendingUsers();
    } catch (error: any) {
      toast({
        title: "Error rejecting user",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const filteredUsers = pendingUsers.filter(
    (user) =>
      user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.school_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatTimeAgo = (dateStr: string) => {
    const date = new Date(dateStr);
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    return `${Math.floor(seconds / 86400)} days ago`;
  };

  return (
    <DashboardLayout role="superuser" userName="System Admin">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Pending Users</h1>
          <p className="text-muted-foreground mt-1">
            Review and approve user registrations across all schools.
          </p>
        </div>

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              className="pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <div className="card-elevated">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>School</TableHead>
                <TableHead>Requested Role</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No pending users</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((pendingUser) => (
                  <TableRow key={pendingUser.id}>
                    <TableCell className="font-medium">{pendingUser.full_name}</TableCell>
                    <TableCell>{pendingUser.email}</TableCell>
                    <TableCell>{pendingUser.school_name}</TableCell>
                    <TableCell>
                      <Badge variant={pendingUser.requested_role === "admin" ? "default" : "secondary"}>
                        {pendingUser.requested_role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatTimeAgo(pendingUser.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleApprove(pendingUser)}
                          title="Approve"
                          className="text-primary hover:text-primary hover:bg-primary/10"
                        >
                          <UserCheck className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleReject(pendingUser)}
                          title="Reject"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        >
                          <UserX className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </DashboardLayout>
  );
}
