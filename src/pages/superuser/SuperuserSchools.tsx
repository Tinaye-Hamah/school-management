import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Building2, Edit, Trash2, Loader2, Copy, Ban, CheckCircle, MessageSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface School {
  id: string;
  name: string;
  level: "primary" | "secondary" | "combined";
  address: string | null;
  phone: string | null;
  email: string | null;
  principal_name: string | null;
  subscription_status: "active" | "expired" | "suspended" | "trial";
  max_students: number;
  created_at: string;
  invite_code: string | null;
  sms_quota: number | null;
  sms_used: number | null;
}

export default function SuperuserSchools() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSmsDialogOpen, setIsSmsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [smsSchool, setSmsSchool] = useState<School | null>(null);
  const [smsQuota, setSmsQuota] = useState(100);
  
  // Form state
  const [formData, setFormData] = useState({
    name: "",
    level: "combined" as "primary" | "secondary" | "combined",
    address: "",
    phone: "",
    email: "",
    principal_name: "",
    max_students: 500,
  });

  const { toast } = useToast();

  const fetchSchools = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("schools")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast({
        title: "Error fetching schools",
        description: error.message,
        variant: "destructive",
      });
    } else {
      setSchools(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSchools();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (editingSchool) {
        const { error } = await supabase
          .from("schools")
          .update(formData)
          .eq("id", editingSchool.id);

        if (error) throw error;
        toast({ title: "School updated successfully" });
      } else {
        const { error } = await supabase
          .from("schools")
          .insert(formData);

        if (error) throw error;
        toast({ title: "School created successfully" });
      }

      setIsDialogOpen(false);
      resetForm();
      fetchSchools();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this school? This will also delete all associated data.")) {
      return;
    }

    const { error } = await supabase
      .from("schools")
      .delete()
      .eq("id", id);

    if (error) {
      toast({
        title: "Error deleting school",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({ title: "School deleted successfully" });
      fetchSchools();
    }
  };

  const handleEdit = (school: School) => {
    setEditingSchool(school);
    setFormData({
      name: school.name,
      level: school.level,
      address: school.address || "",
      phone: school.phone || "",
      email: school.email || "",
      principal_name: school.principal_name || "",
      max_students: school.max_students,
    });
    setIsDialogOpen(true);
  };

  const handleSmsQuotaEdit = (school: School) => {
    setSmsSchool(school);
    setSmsQuota(school.sms_quota || 100);
    setIsSmsDialogOpen(true);
  };

  const handleSmsQuotaSave = async () => {
    if (!smsSchool) return;
    setIsSubmitting(true);

    try {
      const { error } = await supabase
        .from("schools")
        .update({ sms_quota: smsQuota })
        .eq("id", smsSchool.id);

      if (error) throw error;
      toast({ title: "SMS quota updated successfully" });
      setIsSmsDialogOpen(false);
      setSmsSchool(null);
      fetchSchools();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      level: "combined",
      address: "",
      phone: "",
      email: "",
      principal_name: "",
      max_students: 500,
    });
    setEditingSchool(null);
  };

  const filteredSchools = schools.filter(
    (school) =>
      school.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      school.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      school.invite_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      active: "default",
      trial: "secondary",
      expired: "destructive",
      suspended: "destructive",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  const getSmsStatusBadge = (school: School) => {
    const quota = school.sms_quota || 100;
    const used = school.sms_used || 0;
    const remaining = quota - used;
    const percentage = (used / quota) * 100;

    if (remaining <= 0) {
      return <Badge variant="destructive">Exhausted</Badge>;
    } else if (percentage >= 80) {
      return <Badge variant="secondary">{remaining} left</Badge>;
    }
    return <Badge variant="outline">{remaining} left</Badge>;
  };

  const copyInviteCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({
      title: "Invite code copied!",
      description: "Share this code with the school admin to register.",
    });
  };

  const handleSuspend = async (school: School) => {
    try {
      await supabase
        .from("schools")
        .update({ subscription_status: "suspended" })
        .eq("id", school.id);

      toast({ title: "School suspended" });
      fetchSchools();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleActivate = async (school: School) => {
    try {
      await supabase
        .from("schools")
        .update({ subscription_status: "active" })
        .eq("id", school.id);

      toast({ title: "School activated" });
      fetchSchools();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  return (
    <DashboardLayout role="superuser" userName="System Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Schools</h1>
            <p className="text-muted-foreground mt-1">
              Manage all registered schools on the platform.
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add School
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>
                    {editingSchool ? "Edit School" : "Add New School"}
                  </DialogTitle>
                  <DialogDescription>
                    {editingSchool
                      ? "Update the school information below."
                      : "Fill in the details to register a new school."}
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name">School Name *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="level">School Level *</Label>
                    <Select
                      value={formData.level}
                      onValueChange={(v) =>
                        setFormData({ ...formData, level: v as any })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="primary">Primary School</SelectItem>
                        <SelectItem value="secondary">Secondary School</SelectItem>
                        <SelectItem value="combined">Combined (Primary & Secondary)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="principal">Principal Name</Label>
                    <Input
                      id="principal"
                      value={formData.principal_name}
                      onChange={(e) =>
                        setFormData({ ...formData, principal_name: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) =>
                          setFormData({ ...formData, email: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input
                        id="phone"
                        value={formData.phone}
                        onChange={(e) =>
                          setFormData({ ...formData, phone: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="address">Address</Label>
                    <Input
                      id="address"
                      value={formData.address}
                      onChange={(e) =>
                        setFormData({ ...formData, address: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="maxStudents">Max Students</Label>
                    <Input
                      id="maxStudents"
                      type="number"
                      value={formData.max_students}
                      onChange={(e) =>
                        setFormData({ ...formData, max_students: parseInt(e.target.value) })
                      }
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {editingSchool ? "Update School" : "Add School"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* SMS Quota Dialog */}
        <Dialog open={isSmsDialogOpen} onOpenChange={setIsSmsDialogOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Set SMS Quota</DialogTitle>
              <DialogDescription>
                Set the monthly SMS quota for {smsSchool?.name}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label>Current Usage</Label>
                <p className="text-sm text-muted-foreground">
                  {smsSchool?.sms_used || 0} of {smsSchool?.sms_quota || 100} SMS used
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="smsQuota">New SMS Quota</Label>
                <Input
                  id="smsQuota"
                  type="number"
                  value={smsQuota}
                  onChange={(e) => setSmsQuota(parseInt(e.target.value))}
                  min={0}
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleSmsQuotaSave} disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Quota
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search schools..."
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
                <TableHead>School Name</TableHead>
                <TableHead>Invite Code</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>SMS Quota</TableHead>
                <TableHead>Status</TableHead>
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
              ) : filteredSchools.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No schools found</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredSchools.map((school) => (
                  <TableRow key={school.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{school.name}</div>
                        <div className="text-sm text-muted-foreground">{school.principal_name || "No principal"}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {school.invite_code ? (
                        <div className="flex items-center gap-2">
                          <code className="bg-muted px-2 py-1 rounded text-sm font-mono">
                            {school.invite_code}
                          </code>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => copyInviteCode(school.invite_code!)}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="capitalize">{school.level}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getSmsStatusBadge(school)}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => handleSmsQuotaEdit(school)}
                          title="Set SMS Quota"
                        >
                          <MessageSquare className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(school.subscription_status)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {school.subscription_status === "suspended" || school.subscription_status === "expired" ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleActivate(school)}
                            title="Activate School"
                          >
                            <CheckCircle className="h-4 w-4 text-success" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleSuspend(school)}
                            title="Suspend School"
                          >
                            <Ban className="h-4 w-4 text-warning" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(school)}
                          title="Edit School"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(school.id)}
                          title="Delete School"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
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
