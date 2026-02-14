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
import { Plus, Loader2, Banknote, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface IncomeRecord {
  id: string;
  income_type: string;
  amount: number;
  income_date: string;
  description: string;
  payer_name: string | null;
  payment_method: string;
  receipt_number: string | null;
}

export default function AdminIncomeRecords() {
  const [records, setRecords] = useState<IncomeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [form, setForm] = useState({
    income_type: "other", amount: 0, income_date: format(new Date(), "yyyy-MM-dd"),
    description: "", payer_name: "", payment_method: "cash", receipt_number: "",
  });

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const fetchData = async () => {
    if (!schoolId) return;
    setLoading(true);
    const { data } = await supabase.from("income_records").select("*").eq("school_id", schoolId).order("income_date", { ascending: false });
    setRecords(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [schoolId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    setIsSubmitting(true);
    try {
      await supabase.rpc("initialize_chart_of_accounts", { _school_id: schoolId });
      const rcpt = "INC-" + format(new Date(), "yyyyMMdd") + "-" + Math.floor(Math.random() * 10000).toString().padStart(4, "0");
      const { error } = await supabase.from("income_records").insert({
        school_id: schoolId, income_type: form.income_type, amount: form.amount,
        income_date: form.income_date, description: form.description,
        payer_name: form.payer_name || null, payment_method: form.payment_method,
        receipt_number: form.receipt_number || rcpt, recorded_by: user.id,
      });
      if (error) throw error;
      toast({ title: "Income recorded" });
      setIsDialogOpen(false);
      setForm({ income_type: "other", amount: 0, income_date: format(new Date(), "yyyy-MM-dd"), description: "", payer_name: "", payment_method: "cash", receipt_number: "" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally { setIsSubmitting(false); }
  };

  const totalIncome = records.reduce((s, r) => s + Number(r.amount), 0);
  const filteredRecords = records.filter(r => r.description.toLowerCase().includes(searchTerm.toLowerCase()) || r.payer_name?.toLowerCase().includes(searchTerm.toLowerCase()));

  const incomeTypeLabels: Record<string, string> = {
    boarding: "Boarding", transport: "Transport", rental: "Rental",
    donation: "Donation", fine: "Fine/Penalty", registration: "Registration",
    examination: "Examination", other: "Other",
  };

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Other Income</h1>
            <p className="text-muted-foreground mt-1">Record non-fee income (boarding, transport, donations, etc.)</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Record Income</Button></DialogTrigger>
            <DialogContent>
              <form onSubmit={handleSubmit}>
                <DialogHeader><DialogTitle>Record Income</DialogTitle><DialogDescription>Enter income details.</DialogDescription></DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2"><Label>Income Type *</Label>
                      <Select value={form.income_type} onValueChange={v => setForm({ ...form, income_type: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="boarding">Boarding Fees</SelectItem>
                          <SelectItem value="transport">Transport Fees</SelectItem>
                          <SelectItem value="rental">Rental Income</SelectItem>
                          <SelectItem value="donation">Donation</SelectItem>
                          <SelectItem value="fine">Fine/Penalty</SelectItem>
                          <SelectItem value="registration">Registration</SelectItem>
                          <SelectItem value="examination">Examination</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2"><Label>Amount (US$) *</Label><Input type="number" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: parseFloat(e.target.value) })} required /></div>
                  </div>
                  <div className="grid gap-2"><Label>Description *</Label><Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2"><Label>Payer Name</Label><Input value={form.payer_name} onChange={e => setForm({ ...form, payer_name: e.target.value })} /></div>
                    <div className="grid gap-2"><Label>Date</Label><Input type="date" value={form.income_date} onChange={e => setForm({ ...form, income_date: e.target.value })} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2"><Label>Payment Method</Label>
                      <Select value={form.payment_method} onValueChange={v => setForm({ ...form, payment_method: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">Cash</SelectItem><SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                          <SelectItem value="mobile_money">Mobile Money</SelectItem><SelectItem value="cheque">Cheque</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2"><Label>Receipt #</Label><Input value={form.receipt_number} onChange={e => setForm({ ...form, receipt_number: e.target.value })} placeholder="Auto-generated if empty" /></div>
                  </div>
                </div>
                <DialogFooter><Button type="submit" disabled={isSubmitting}>{isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Record Income</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="stat-card"><p className="text-sm text-muted-foreground">Total Other Income</p><p className="text-3xl font-bold font-display text-green-600">US${totalIncome.toFixed(2)}</p></div>
          <div className="stat-card"><p className="text-sm text-muted-foreground">Records</p><p className="text-3xl font-bold font-display">{records.length}</p></div>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search income records..." className="pl-10" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>

        <div className="card-elevated">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Description</TableHead>
              <TableHead>Payer</TableHead><TableHead>Method</TableHead><TableHead className="text-right">Amount</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></TableCell></TableRow>
              : filteredRecords.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-8"><Banknote className="h-12 w-12 mx-auto text-muted-foreground mb-2" /><p className="text-muted-foreground">No income records</p></TableCell></TableRow>
              : filteredRecords.map(r => (
                <TableRow key={r.id}>
                  <TableCell>{format(new Date(r.income_date), "d MMM yyyy")}</TableCell>
                  <TableCell><Badge variant="outline">{incomeTypeLabels[r.income_type] || r.income_type}</Badge></TableCell>
                  <TableCell className="font-medium">{r.description}</TableCell>
                  <TableCell>{r.payer_name || "-"}</TableCell>
                  <TableCell className="capitalize">{r.payment_method.replace("_", " ")}</TableCell>
                  <TableCell className="text-right font-medium text-green-600">US${Number(r.amount).toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </DashboardLayout>
  );
}
