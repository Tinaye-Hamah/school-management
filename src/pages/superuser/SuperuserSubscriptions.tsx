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
import { Plus, Search, CreditCard, Loader2, Ban, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format, addMonths } from "date-fns";

interface School {
  id: string;
  name: string;
  subscription_status: string;
}

interface Subscription {
  id: string;
  school_id: string;
  plan_name: string;
  amount: number;
  start_date: string;
  end_date: string;
  status: "active" | "expired" | "suspended" | "trial";
  payment_reference: string | null;
  schools: School;
}

export default function SuperuserSubscriptions() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    school_id: "",
    plan_name: "Primary School",
    amount: 15,
    months: 1,
    payment_reference: "",
  });

  const { toast } = useToast();

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch subscriptions with school info
    const { data: subsData, error: subsError } = await supabase
      .from("subscriptions")
      .select("*, schools(id, name, subscription_status)")
      .order("created_at", { ascending: false });

    if (subsError) {
      console.error("Error fetching subscriptions:", subsError);
    } else {
      setSubscriptions(subsData || []);
    }

    // Fetch all schools for dropdown
    const { data: schoolsData } = await supabase
      .from("schools")
      .select("id, name, subscription_status")
      .order("name");
    
    setSchools(schoolsData || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const startDate = new Date();
      const endDate = addMonths(startDate, formData.months);

      // Create subscription
      const { error: subError } = await supabase.from("subscriptions").insert({
        school_id: formData.school_id,
        plan_name: formData.plan_name,
        amount: formData.amount,
        start_date: startDate.toISOString().split("T")[0],
        end_date: endDate.toISOString().split("T")[0],
        status: "active",
        payment_reference: formData.payment_reference || null,
      });

      if (subError) throw subError;

      // Update school subscription status
      const { error: schoolError } = await supabase
        .from("schools")
        .update({
          subscription_status: "active",
          subscription_expires_at: endDate.toISOString(),
        })
        .eq("id", formData.school_id);

      if (schoolError) throw schoolError;

      toast({ title: "Subscription activated successfully" });
      setIsDialogOpen(false);
      resetForm();
      fetchData();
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

  const handleSuspend = async (subscription: Subscription) => {
    if (!confirm("Are you sure you want to suspend this subscription?")) return;

    try {
      await supabase
        .from("subscriptions")
        .update({ status: "suspended" })
        .eq("id", subscription.id);

      await supabase
        .from("schools")
        .update({ subscription_status: "suspended" })
        .eq("id", subscription.school_id);

      toast({ title: "Subscription suspended" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleActivate = async (subscription: Subscription) => {
    try {
      await supabase
        .from("subscriptions")
        .update({ status: "active" })
        .eq("id", subscription.id);

      await supabase
        .from("schools")
        .update({ subscription_status: "active" })
        .eq("id", subscription.school_id);

      toast({ title: "Subscription activated" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const resetForm = () => {
    setFormData({
      school_id: "",
      plan_name: "Primary School",
      amount: 15,
      months: 1,
      payment_reference: "",
    });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      active: "default",
      trial: "secondary",
      expired: "destructive",
      suspended: "destructive",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  const filteredSubscriptions = subscriptions.filter((sub) =>
    sub.schools?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <DashboardLayout role="superuser" userName="System Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Subscriptions</h1>
            <p className="text-muted-foreground mt-1">
              Manage school subscriptions and billing.
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Subscription
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>Create Subscription</DialogTitle>
                  <DialogDescription>
                    Activate a subscription for a school.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label>School *</Label>
                    <Select
                      value={formData.school_id}
                      onValueChange={(v) => setFormData({ ...formData, school_id: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select school" />
                      </SelectTrigger>
                      <SelectContent>
                        {schools.map((school) => (
                          <SelectItem key={school.id} value={school.id}>
                            {school.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>Plan</Label>
                    <Select
                      value={formData.plan_name}
                      onValueChange={(v) => {
                        const amounts: Record<string, number> = {
                          "Primary School": 15,
                          "Secondary School": 25,
                          "Combined": 35,
                        };
                        setFormData({ ...formData, plan_name: v, amount: amounts[v] || 15 });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Primary School">Primary School - US$15/mo</SelectItem>
                        <SelectItem value="Secondary School">Secondary School - US$25/mo</SelectItem>
                        <SelectItem value="Combined">Combined - US$35/mo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Duration (months)</Label>
                      <Input
                        type="number"
                        min={1}
                        max={24}
                        value={formData.months}
                        onChange={(e) =>
                          setFormData({ ...formData, months: parseInt(e.target.value) })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Amount (US$)</Label>
                      <Input
                        type="number"
                        value={formData.amount * formData.months}
                        readOnly
                        className="bg-muted"
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label>Payment Reference</Label>
                    <Input
                      placeholder="Optional reference number"
                      value={formData.payment_reference}
                      onChange={(e) =>
                        setFormData({ ...formData, payment_reference: e.target.value })
                      }
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isSubmitting || !formData.school_id}>
                    {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Activate Subscription
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by school name..."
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
                <TableHead>School</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Start Date</TableHead>
                <TableHead>End Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filteredSubscriptions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <CreditCard className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No subscriptions found</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredSubscriptions.map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell className="font-medium">{sub.schools?.name}</TableCell>
                    <TableCell>{sub.plan_name}</TableCell>
                    <TableCell>${sub.amount}</TableCell>
                    <TableCell>{format(new Date(sub.start_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{format(new Date(sub.end_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{getStatusBadge(sub.status)}</TableCell>
                    <TableCell className="text-right">
                      {sub.status === "active" ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleSuspend(sub)}
                        >
                          <Ban className="h-4 w-4 mr-1" />
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleActivate(sub)}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Activate
                        </Button>
                      )}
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
