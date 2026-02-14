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
import { Plus, Search, Loader2, Truck, CreditCard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface Supplier {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  category: string | null;
  balance: number;
  is_active: boolean;
}

interface SupplierPayment {
  id: string;
  supplier_id: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  reference_number: string | null;
  description: string | null;
  invoice_number: string | null;
  suppliers?: { name: string };
}

export default function AdminSuppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [payments, setPayments] = useState<SupplierPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSupplierDialogOpen, setIsSupplierDialogOpen] = useState(false);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<"suppliers" | "payments">("suppliers");

  const [supplierForm, setSupplierForm] = useState({
    name: "", contact_person: "", phone: "", email: "", address: "", category: "",
  });

  const [paymentForm, setPaymentForm] = useState({
    supplier_id: "", amount: 0, payment_date: format(new Date(), "yyyy-MM-dd"),
    payment_method: "cash", reference_number: "", description: "", invoice_number: "",
  });

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const fetchData = async () => {
    if (!schoolId) return;
    setLoading(true);
    const [{ data: supData }, { data: payData }] = await Promise.all([
      supabase.from("suppliers").select("*").eq("school_id", schoolId).order("name"),
      supabase.from("supplier_payments").select("*, suppliers(name)").eq("school_id", schoolId).order("payment_date", { ascending: false }),
    ]);
    setSuppliers(supData || []);
    setPayments(payData || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [schoolId]);

  const handleSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from("suppliers").insert({
        school_id: schoolId, name: supplierForm.name,
        contact_person: supplierForm.contact_person || null,
        phone: supplierForm.phone || null, email: supplierForm.email || null,
        address: supplierForm.address || null, category: supplierForm.category || null,
      });
      if (error) throw error;
      toast({ title: "Supplier added" });
      setIsSupplierDialogOpen(false);
      setSupplierForm({ name: "", contact_person: "", phone: "", email: "", address: "", category: "" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally { setIsSubmitting(false); }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    setIsSubmitting(true);
    try {
      await supabase.rpc("initialize_chart_of_accounts", { _school_id: schoolId });
      const { error } = await supabase.from("supplier_payments").insert({
        school_id: schoolId, supplier_id: paymentForm.supplier_id,
        amount: paymentForm.amount, payment_date: paymentForm.payment_date,
        payment_method: paymentForm.payment_method,
        reference_number: paymentForm.reference_number || null,
        description: paymentForm.description || null,
        invoice_number: paymentForm.invoice_number || null,
        recorded_by: user.id,
      });
      if (error) throw error;
      toast({ title: "Payment recorded" });
      setIsPaymentDialogOpen(false);
      setPaymentForm({ supplier_id: "", amount: 0, payment_date: format(new Date(), "yyyy-MM-dd"), payment_method: "cash", reference_number: "", description: "", invoice_number: "" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally { setIsSubmitting(false); }
  };

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Suppliers</h1>
            <p className="text-muted-foreground mt-1">Manage suppliers and accounts payable.</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline"><CreditCard className="h-4 w-4 mr-2" />Record Payment</Button>
              </DialogTrigger>
              <DialogContent>
                <form onSubmit={handlePaymentSubmit}>
                  <DialogHeader><DialogTitle>Record Supplier Payment</DialogTitle></DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label>Supplier *</Label>
                      <Select value={paymentForm.supplier_id} onValueChange={v => setPaymentForm({ ...paymentForm, supplier_id: v })}>
                        <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                        <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2"><Label>Amount (US$) *</Label><Input type="number" step="0.01" value={paymentForm.amount} onChange={e => setPaymentForm({ ...paymentForm, amount: parseFloat(e.target.value) })} required /></div>
                      <div className="grid gap-2"><Label>Date</Label><Input type="date" value={paymentForm.payment_date} onChange={e => setPaymentForm({ ...paymentForm, payment_date: e.target.value })} /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2"><Label>Payment Method</Label>
                        <Select value={paymentForm.payment_method} onValueChange={v => setPaymentForm({ ...paymentForm, payment_method: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">Cash</SelectItem><SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                            <SelectItem value="cheque">Cheque</SelectItem><SelectItem value="mobile_money">Mobile Money</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2"><Label>Invoice #</Label><Input value={paymentForm.invoice_number} onChange={e => setPaymentForm({ ...paymentForm, invoice_number: e.target.value })} /></div>
                    </div>
                    <div className="grid gap-2"><Label>Description</Label><Input value={paymentForm.description} onChange={e => setPaymentForm({ ...paymentForm, description: e.target.value })} /></div>
                  </div>
                  <DialogFooter><Button type="submit" disabled={isSubmitting}>{isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Record Payment</Button></DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
            <Dialog open={isSupplierDialogOpen} onOpenChange={setIsSupplierDialogOpen}>
              <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Supplier</Button></DialogTrigger>
              <DialogContent>
                <form onSubmit={handleSupplierSubmit}>
                  <DialogHeader><DialogTitle>Add Supplier</DialogTitle></DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2"><Label>Name *</Label><Input value={supplierForm.name} onChange={e => setSupplierForm({ ...supplierForm, name: e.target.value })} required /></div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2"><Label>Contact Person</Label><Input value={supplierForm.contact_person} onChange={e => setSupplierForm({ ...supplierForm, contact_person: e.target.value })} /></div>
                      <div className="grid gap-2"><Label>Phone</Label><Input value={supplierForm.phone} onChange={e => setSupplierForm({ ...supplierForm, phone: e.target.value })} /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2"><Label>Email</Label><Input type="email" value={supplierForm.email} onChange={e => setSupplierForm({ ...supplierForm, email: e.target.value })} /></div>
                      <div className="grid gap-2"><Label>Category</Label><Input value={supplierForm.category} onChange={e => setSupplierForm({ ...supplierForm, category: e.target.value })} placeholder="e.g. Stationery, Food" /></div>
                    </div>
                    <div className="grid gap-2"><Label>Address</Label><Input value={supplierForm.address} onChange={e => setSupplierForm({ ...supplierForm, address: e.target.value })} /></div>
                  </div>
                  <DialogFooter><Button type="submit" disabled={isSubmitting}>{isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Add Supplier</Button></DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="stat-card"><p className="text-sm text-muted-foreground">Total Suppliers</p><p className="text-3xl font-bold font-display">{suppliers.length}</p></div>
          <div className="stat-card"><p className="text-sm text-muted-foreground">Total Paid</p><p className="text-3xl font-bold font-display text-destructive">US${payments.reduce((s, p) => s + Number(p.amount), 0).toFixed(2)}</p></div>
          <div className="stat-card"><p className="text-sm text-muted-foreground">Payments This Month</p><p className="text-3xl font-bold font-display">{payments.filter(p => new Date(p.payment_date).getMonth() === new Date().getMonth()).length}</p></div>
        </div>

        <div className="flex gap-2 mb-4">
          <Button variant={activeTab === "suppliers" ? "default" : "outline"} onClick={() => setActiveTab("suppliers")}>Suppliers</Button>
          <Button variant={activeTab === "payments" ? "default" : "outline"} onClick={() => setActiveTab("payments")}>Payments</Button>
        </div>

        {activeTab === "suppliers" && (
          <div className="card-elevated">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Name</TableHead><TableHead>Contact</TableHead><TableHead>Phone</TableHead>
                <TableHead>Category</TableHead><TableHead>Status</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {loading ? <TableRow><TableCell colSpan={5} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></TableCell></TableRow>
                : suppliers.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-8"><Truck className="h-12 w-12 mx-auto text-muted-foreground mb-2" /><p className="text-muted-foreground">No suppliers added</p></TableCell></TableRow>
                : suppliers.map(s => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.contact_person || "-"}</TableCell>
                    <TableCell>{s.phone || "-"}</TableCell>
                    <TableCell><Badge variant="outline">{s.category || "General"}</Badge></TableCell>
                    <TableCell>{s.is_active ? <Badge className="bg-green-600">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {activeTab === "payments" && (
          <div className="card-elevated">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Date</TableHead><TableHead>Supplier</TableHead><TableHead>Description</TableHead>
                <TableHead>Invoice #</TableHead><TableHead>Method</TableHead><TableHead className="text-right">Amount</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {loading ? <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></TableCell></TableRow>
                : payments.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-8"><p className="text-muted-foreground">No payments recorded</p></TableCell></TableRow>
                : payments.map(p => (
                  <TableRow key={p.id}>
                    <TableCell>{format(new Date(p.payment_date), "d MMM yyyy")}</TableCell>
                    <TableCell className="font-medium">{p.suppliers?.name}</TableCell>
                    <TableCell>{p.description || "-"}</TableCell>
                    <TableCell>{p.invoice_number || "-"}</TableCell>
                    <TableCell className="capitalize">{p.payment_method.replace("_", " ")}</TableCell>
                    <TableCell className="text-right font-medium">US${Number(p.amount).toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
