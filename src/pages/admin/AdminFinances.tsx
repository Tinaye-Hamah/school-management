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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, DollarSign, Receipt, Loader2, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface Payment {
  id: string;
  student_id: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  receipt_number: string | null;
  status: string;
  notes: string | null;
  students?: { first_name: string; last_name: string; student_number: string };
}

interface FeeStructure {
  id: string;
  name: string;
  description: string | null;
  amount: number;
  frequency: string;
  applicable_to: string;
}

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  student_number: string;
}

export default function AdminFinances() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isFeeDialogOpen, setIsFeeDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [paymentForm, setPaymentForm] = useState({
    student_id: "",
    fee_structure_id: "",
    amount: 0,
    payment_method: "cash",
    notes: "",
  });

  const [feeForm, setFeeForm] = useState({
    name: "",
    description: "",
    amount: 0,
    frequency: "term",
    applicable_to: "all",
  });

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const fetchData = async () => {
    if (!schoolId) return;
    
    setLoading(true);

    const { data: paymentsData } = await supabase
      .from("payments")
      .select("*, students(first_name, last_name, student_number)")
      .eq("school_id", schoolId)
      .order("payment_date", { ascending: false });
    
    setPayments(paymentsData || []);

    const { data: feesData } = await supabase
      .from("fee_structures")
      .select("*")
      .eq("school_id", schoolId)
      .order("name");
    
    setFeeStructures(feesData || []);

    const { data: studentsData } = await supabase
      .from("students")
      .select("id, first_name, last_name, student_number")
      .eq("school_id", schoolId)
      .order("first_name");
    
    setStudents(studentsData || []);

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [schoolId]);

  const generateReceiptNumber = () => {
    const date = format(new Date(), "yyyyMMdd");
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
    return `RCP-${date}-${random}`;
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    
    setIsSubmitting(true);

    try {
      const { error } = await supabase.from("payments").insert({
        school_id: schoolId,
        student_id: paymentForm.student_id,
        fee_structure_id: paymentForm.fee_structure_id || null,
        amount: paymentForm.amount,
        payment_method: paymentForm.payment_method,
        receipt_number: generateReceiptNumber(),
        status: "paid",
        notes: paymentForm.notes || null,
        recorded_by: user.id,
      });

      if (error) throw error;
      
      toast({ title: "Payment recorded successfully" });
      setIsPaymentDialogOpen(false);
      setPaymentForm({ student_id: "", fee_structure_id: "", amount: 0, payment_method: "cash", notes: "" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFeeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    
    setIsSubmitting(true);

    try {
      const { error } = await supabase.from("fee_structures").insert({
        school_id: schoolId,
        ...feeForm,
      });

      if (error) throw error;
      
      toast({ title: "Fee structure created" });
      setIsFeeDialogOpen(false);
      setFeeForm({ name: "", description: "", amount: 0, frequency: "term", applicable_to: "all" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Finances</h1>
            <p className="text-muted-foreground mt-1">
              Manage fee collection and financial records.
            </p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">Total Collected</p>
            <p className="text-3xl font-bold font-display text-success">US${totalCollected.toFixed(2)}</p>
          </div>
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">Payments This Month</p>
            <p className="text-3xl font-bold font-display">{payments.length}</p>
          </div>
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">Fee Structures</p>
            <p className="text-3xl font-bold font-display">{feeStructures.length}</p>
          </div>
        </div>

        <Tabs defaultValue="payments">
          <TabsList>
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="fees">Fee Structures</TabsTrigger>
          </TabsList>

          <TabsContent value="payments" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search payments..."
                  className="pl-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Record Payment
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <form onSubmit={handlePaymentSubmit}>
                    <DialogHeader>
                      <DialogTitle>Record Payment</DialogTitle>
                      <DialogDescription>Enter the payment details below.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label>Student *</Label>
                        <Select
                          value={paymentForm.student_id}
                          onValueChange={(v) => setPaymentForm({ ...paymentForm, student_id: v })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select student" />
                          </SelectTrigger>
                          <SelectContent>
                            {students.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.first_name} {s.last_name} ({s.student_number})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label>Fee Type</Label>
                        <Select
                          value={paymentForm.fee_structure_id}
                          onValueChange={(v) => {
                            const fee = feeStructures.find(f => f.id === v);
                            setPaymentForm({ 
                              ...paymentForm, 
                              fee_structure_id: v,
                              amount: fee ? fee.amount : paymentForm.amount 
                            });
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select (optional)" />
                          </SelectTrigger>
                          <SelectContent>
                            {feeStructures.map((f) => (
                              <SelectItem key={f.id} value={f.id}>
                                {f.name} - US${f.amount}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                          <Label>Amount *</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={paymentForm.amount}
                            onChange={(e) => setPaymentForm({ ...paymentForm, amount: parseFloat(e.target.value) })}
                            required
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>Payment Method</Label>
                          <Select
                            value={paymentForm.payment_method}
                            onValueChange={(v) => setPaymentForm({ ...paymentForm, payment_method: v })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cash">Cash</SelectItem>
                              <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                              <SelectItem value="ecocash">EcoCash</SelectItem>
                              <SelectItem value="onemoney">OneMoney</SelectItem>
                              <SelectItem value="innbucks">InnBucks</SelectItem>
                              <SelectItem value="zipit">ZIPIT</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label>Notes</Label>
                        <Input
                          value={paymentForm.notes}
                          onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                          placeholder="Optional notes"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit" disabled={isSubmitting || !paymentForm.student_id}>
                        {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        Record Payment
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="card-elevated">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Receipt #</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                      </TableCell>
                    </TableRow>
                  ) : payments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8">
                        <Receipt className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">No payments recorded</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell className="font-mono text-sm">{payment.receipt_number}</TableCell>
                        <TableCell>
                          {payment.students?.first_name} {payment.students?.last_name}
                        </TableCell>
                        <TableCell className="font-semibold">US${payment.amount}</TableCell>
                        <TableCell className="capitalize">{payment.payment_method.replace("_", " ")}</TableCell>
                        <TableCell>{format(new Date(payment.payment_date), "d MMM yyyy")}</TableCell>
                        <TableCell>
                          <Badge variant={payment.status === "paid" ? "default" : "secondary"}>
                            {payment.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="fees" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={isFeeDialogOpen} onOpenChange={setIsFeeDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Fee Structure
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <form onSubmit={handleFeeSubmit}>
                    <DialogHeader>
                      <DialogTitle>Add Fee Structure</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label>Fee Name *</Label>
                        <Input
                          value={feeForm.name}
                          onChange={(e) => setFeeForm({ ...feeForm, name: e.target.value })}
                          placeholder="e.g., Tuition Fee"
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Description</Label>
                        <Input
                          value={feeForm.description}
                          onChange={(e) => setFeeForm({ ...feeForm, description: e.target.value })}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                          <Label>Amount *</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={feeForm.amount}
                            onChange={(e) => setFeeForm({ ...feeForm, amount: parseFloat(e.target.value) })}
                            required
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>Frequency</Label>
                          <Select
                            value={feeForm.frequency}
                            onValueChange={(v) => setFeeForm({ ...feeForm, frequency: v })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="once">Once</SelectItem>
                              <SelectItem value="monthly">Monthly</SelectItem>
                              <SelectItem value="term">Per Term</SelectItem>
                              <SelectItem value="yearly">Yearly</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        Add Fee
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {feeStructures.map((fee) => (
                <div key={fee.id} className="card-elevated p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold">{fee.name}</h3>
                      <p className="text-sm text-muted-foreground">{fee.description || "No description"}</p>
                    </div>
                    <DollarSign className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="mt-4">
                    <p className="text-2xl font-bold">${fee.amount}</p>
                    <p className="text-sm text-muted-foreground capitalize">{fee.frequency}</p>
                  </div>
                </div>
              ))}
              {feeStructures.length === 0 && (
                <div className="col-span-full text-center py-8">
                  <DollarSign className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">No fee structures defined</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
