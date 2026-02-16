import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, UserPlus, Trash2, Shield, AlertCircle } from "lucide-react";

interface BursarUser {
  user_id: string;
  email: string;
  full_name: string;
  created_at: string;
}

export function BursarManagement() {
  const [bursars, setBursars] = useState<BursarUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [email, setEmail] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const { schoolId, user } = useAuth();
  const { toast } = useToast();

  const fetchBursars = async () => {
    if (!schoolId) return;
    setLoading(true);

    // Get all bursar roles for this school
    const { data: roles, error } = await supabase
      .from("user_roles")
      .select("user_id, created_at")
      .eq("school_id", schoolId)
      .eq("role", "bursar");

    if (error) {
      console.error("Error fetching bursars:", error);
      setLoading(false);
      return;
    }

    if (!roles || roles.length === 0) {
      setBursars([]);
      setLoading(false);
      return;
    }

    // Get profiles for these users
    const userIds = roles.map((r) => r.user_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, email, full_name")
      .in("user_id", userIds);

    const bursarList: BursarUser[] = roles.map((role) => {
      const profile = profiles?.find((p) => p.user_id === role.user_id);
      return {
        user_id: role.user_id,
        email: profile?.email || "Unknown",
        full_name: profile?.full_name || "Unknown",
        created_at: role.created_at,
      };
    });

    setBursars(bursarList);
    setLoading(false);
  };

  useEffect(() => {
    fetchBursars();
  }, [schoolId]);

  const handleAssignBursar = async () => {
    if (!schoolId || !email.trim()) return;
    setAssigning(true);

    try {
      // Find user by email in profiles
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .eq("email", email.trim().toLowerCase())
        .maybeSingle();

      if (profileError || !profile) {
        toast({
          title: "User not found",
          description: "No registered user found with that email address. They must create an account first.",
          variant: "destructive",
        });
        setAssigning(false);
        return;
      }

      // Check if user already belongs to this school
      const { data: existingRole } = await supabase
        .from("user_roles")
        .select("id, role")
        .eq("user_id", profile.user_id)
        .eq("school_id", schoolId)
        .maybeSingle();

      if (existingRole?.role === "bursar") {
        toast({
          title: "Already a bursar",
          description: "This user is already assigned as a bursar for your school.",
          variant: "destructive",
        });
        setAssigning(false);
        return;
      }

      // If user has another role at this school, we add bursar as additional role
      const { error: roleError } = await supabase
        .from("user_roles")
        .insert({
          user_id: profile.user_id,
          role: "bursar" as any,
          school_id: schoolId,
        });

      if (roleError) {
        // Could be duplicate constraint
        toast({
          title: "Error assigning bursar",
          description: roleError.message,
          variant: "destructive",
        });
        setAssigning(false);
        return;
      }

      toast({
        title: "Bursar assigned",
        description: `${profile.full_name} has been assigned as a bursar for your school.`,
      });
      setEmail("");
      setDialogOpen(false);
      fetchBursars();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setAssigning(false);
    }
  };

  const handleRemoveBursar = async (userId: string, name: string) => {
    if (!schoolId) return;

    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("school_id", schoolId)
      .eq("role", "bursar" as any);

    if (error) {
      toast({
        title: "Error removing bursar",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Bursar removed",
      description: `${name} has been removed as a bursar.`,
    });
    fetchBursars();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Bursar Management
              </CardTitle>
              <CardDescription>
                Assign a bursar to manage your school's finances. The bursar will have their own portal with access to fee collection, expenses, payroll, suppliers, and financial reports.
              </CardDescription>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Assign Bursar
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Assign a Bursar</DialogTitle>
                  <DialogDescription>
                    Enter the email address of a registered user to assign them the bursar role. They must already have an account on the platform.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="grid gap-2">
                    <Label>User Email</Label>
                    <Input
                      type="email"
                      placeholder="bursar@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 text-sm text-muted-foreground">
                    <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                    <p>
                      The user must have an existing account. If they don't, ask them to sign up first using your school's invite code, then assign the bursar role here.
                    </p>
                  </div>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Cancel</Button>
                  </DialogClose>
                  <Button onClick={handleAssignBursar} disabled={assigning || !email.trim()}>
                    {assigning && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Assign Bursar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : bursars.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Shield className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No bursar assigned</p>
              <p className="text-sm mt-1">
                Assign a bursar to delegate financial management for your school.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bursars.map((bursar) => (
                  <TableRow key={bursar.user_id}>
                    <TableCell className="font-medium">{bursar.full_name}</TableCell>
                    <TableCell>{bursar.email}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(bursar.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="default">Active</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleRemoveBursar(bursar.user_id, bursar.full_name)}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Remove
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What can a Bursar do?</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: "Fee Collection", desc: "Record student fee payments and manage billing" },
              { title: "Expenses", desc: "Track and categorize school expenses" },
              { title: "Suppliers", desc: "Manage supplier accounts and payments" },
              { title: "Payroll", desc: "Process staff salaries and allowances" },
              { title: "Other Income", desc: "Record non-fee revenue like boarding, transport" },
              { title: "Financial Reports", desc: "View income statements, trial balance, and journals" },
            ].map((item) => (
              <div key={item.title} className="p-3 rounded-lg border">
                <p className="font-medium text-sm">{item.title}</p>
                <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
