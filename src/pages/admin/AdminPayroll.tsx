import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Loader2, Users, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface PayrollRecord {
  id: string;
  employee_name: string;
  employee_type: string;
  basic_salary: number;
  allowances: number;
  deductions: number;
  net_salary: number;
  payment_month: string;
  payment_date: string | null;
  payment_method: string;
  status: string;
  notes: string | null;
  teacher_id: string | null;
}

interface Teacher {
  id: string;
  user_id: string;
  profiles?: { full_name: string }[];
}

export default function AdminPayroll() {
  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [teachers, setTeachers] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));

  const [form, setForm] = useState({
    teacher_id: "", employee_name: "", employee_type: "teaching",
    basic_salary: 0, allowances: 0, deductions: 0,
    payment_month: format(new Date(), "yyyy-MM"),
    payment_method: "bank_transfer", notes: "",
  });

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const fetchData = async () => {
    if (!schoolId) return;
    setLoading(true);

    const [{ data: payrollData }, { data: teacherData }] = await Promise.all([
      supabase.from("payroll_records").select("*").eq("school_id", schoolId).order("payment_month", { ascending: false }).order("employee_name"),
      supabase.from("teachers").select("id, user_id").eq("school_id", schoolId).eq("status", "active"),
    ]);

    setRecords(payrollData || []);

    // Fetch teacher names from profiles
    if (teacherData && teacherData.length > 0) {
      const userIds = teacherData.map(t => t.user_id);
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
      const profileMap = Object.fromEntries((profiles || []).map(p => [p.user_id, p.full_name]));
      setTeachers(teacherData.map(t => ({ id: t.id, name: profileMap[t.user_id] || "Unknown" })));
    }

    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [schoolId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    setIsSubmitting(true);
    try {
      await supabase.rpc("initialize_chart_of_accounts", { _school_id: schoolId });
      const netSalary = form.basic_salary + form.allowances - form.deductions;
      const { error } = await supabase.from("payroll_records").insert({
        school_id: schoolId,
        teacher_id: form.teacher_id || null,
        employee_name: form.employee_name,
        employee_type: form.employee_type,
        basic_salary: form.basic_salary,
        allowances: form.allowances,
        deductions: form.deductions,
        net_salary: netSalary,
        payment_month: form.payment_month,
        payment_method: form.payment_method,
        status: "pending",
        recorded_by: user.id,
        notes: form.notes || null,
      });
      if (error) throw error;
      toast({ title: "Payroll record created" });
      setIsDialogOpen(false);
      setForm({ teacher_id: "", employee_name: "", employee_type: "teaching", basic_salary: 0, allowances: 0, deductions: 0, payment_month: format(new Date(), "yyyy-MM"), payment_method: "bank_transfer", notes: "" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally { setIsSubmitting(false); }
  };

  const markAsPaid = async (recordId: string) => {
    try {
      const { error } = await supabase.from("payroll_records").update({
        status: "paid", payment_date: format(new Date(), "yyyy-MM-dd"),
      }).eq("id", recordId);
      if (error) throw error;
      toast({ title: "Marked as paid" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const filteredRecords = records.filter(r => r.payment_month.startsWith(selectedMonth.slice(0, 7)));
  const totalNet = filteredRecords.reduce((s, r) => s + Number(r.net_salary), 0);
  const paidCount = filteredRecords.filter(r => r.status === "paid").length;

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Payroll</h1>
            <p className="text-muted-foreground mt-1">Manage staff salary records.</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Payroll Record</Button></DialogTrigger>
            <DialogContent className="max-w-lg">
              <form onSubmit={handleSubmit}>
                <DialogHeader><DialogTitle>Add Payroll Record</DialogTitle></DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Staff Member</Label>
                      <Select value={form.teacher_id} onValueChange={v => {
                        const t = teachers.find(x => x.id === v);
                        setForm({ ...form, teacher_id: v, employee_name: t?.name || form.employee_name });
                      }}>
                        <SelectTrigger><SelectValue placeholder="Select (optional)" /></SelectTrigger>
                        <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Employee Name *</Label>
                      <Input value={form.employee_name} onChange={e => setForm({ ...form, employee_name: e.target.value })} required />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2"><Label>Type</Label>
                      <Select value={form.employee_type} onValueChange={v => setForm({ ...form, employee_type: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="teaching">Teaching Staff</SelectItem>
                          <SelectItem value="non-teaching">Non-Teaching Staff</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2"><Label>Payment Month *</Label><Input type="month" value={form.payment_month} onChange={e => setForm({ ...form, payment_month: e.target.value })} required /></div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="grid gap-2"><Label>Basic Salary *</Label><Input type="number" step="0.01" value={form.basic_salary} onChange={e => setForm({ ...form, basic_salary: parseFloat(e.target.value) || 0 })} required /></div>
                    <div className="grid gap-2"><Label>Allowances</Label><Input type="number" step="0.01" value={form.allowances} onChange={e => setForm({ ...form, allowances: parseFloat(e.target.value) || 0 })} /></div>
                    <div className="grid gap-2"><Label>Deductions</Label><Input type="number" step="0.01" value={form.deductions} onChange={e => setForm({ ...form, deductions: parseFloat(e.target.value) || 0 })} /></div>
                  </div>
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground">Net Salary</p>
                    <p className="text-xl font-bold">US${(form.basic_salary + form.allowances - form.deductions).toFixed(2)}</p>
                  </div>
                  <div className="grid gap-2"><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
                </div>
                <DialogFooter><Button type="submit" disabled={isSubmitting}>{isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Create Record</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="stat-card"><p className="text-sm text-muted-foreground">Total Net Salary</p><p className="text-3xl font-bold font-display">US${totalNet.toFixed(2)}</p></div>
          <div className="stat-card"><p className="text-sm text-muted-foreground">Records</p><p className="text-3xl font-bold font-display">{filteredRecords.length}</p></div>
          <div className="stat-card"><p className="text-sm text-muted-foreground">Paid</p><p className="text-3xl font-bold font-display text-green-600">{paidCount}/{filteredRecords.length}</p></div>
        </div>

        <div className="flex items-center gap-4">
          <Label>Month:</Label>
          <Input type="month" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className="w-48" />
        </div>

        <div className="card-elevated">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Employee</TableHead><TableHead>Type</TableHead><TableHead>Basic</TableHead>
              <TableHead>Allowances</TableHead><TableHead>Deductions</TableHead><TableHead>Net Salary</TableHead>
              <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={8} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></TableCell></TableRow>
              : filteredRecords.length === 0 ? <TableRow><TableCell colSpan={8} className="text-center py-8"><Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" /><p className="text-muted-foreground">No payroll records for this month</p></TableCell></TableRow>
              : filteredRecords.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.employee_name}</TableCell>
                  <TableCell className="capitalize">{r.employee_type.replace("-", " ")}</TableCell>
                  <TableCell>US${Number(r.basic_salary).toFixed(2)}</TableCell>
                  <TableCell>US${Number(r.allowances).toFixed(2)}</TableCell>
                  <TableCell>US${Number(r.deductions).toFixed(2)}</TableCell>
                  <TableCell className="font-medium">US${Number(r.net_salary).toFixed(2)}</TableCell>
                  <TableCell>
                    {r.status === "paid" ? <Badge className="bg-green-600">Paid</Badge> : <Badge variant="secondary">Pending</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.status === "pending" && (
                      <Button variant="outline" size="sm" onClick={() => markAsPaid(r.id)}>
                        <CheckCircle className="h-4 w-4 mr-1" />Mark Paid
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </DashboardLayout>
  );
}
