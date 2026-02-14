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
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Search, Loader2, Receipt, FolderPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface Expense {
  id: string;
  amount: number;
  expense_date: string;
  description: string;
  vendor: string | null;
  payment_method: string;
  receipt_reference: string | null;
  status: string;
  notes: string | null;
  category_id: string | null;
  expense_categories?: { name: string } | null;
}

interface ExpenseCategory {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

export default function AdminExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isExpenseDialogOpen, setIsExpenseDialogOpen] = useState(false);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [expenseForm, setExpenseForm] = useState({
    category_id: "", amount: 0, expense_date: format(new Date(), "yyyy-MM-dd"),
    description: "", vendor: "", payment_method: "cash", receipt_reference: "", notes: "",
  });

  const [categoryForm, setCategoryForm] = useState({ name: "", description: "" });

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const fetchData = async () => {
    if (!schoolId) return;
    setLoading(true);

    const [{ data: expData }, { data: catData }] = await Promise.all([
      supabase.from("expenses").select("*, expense_categories(name)").eq("school_id", schoolId).order("expense_date", { ascending: false }),
      supabase.from("expense_categories").select("*").eq("school_id", schoolId).order("name"),
    ]);

    setExpenses(expData || []);
    setCategories(catData || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [schoolId]);

  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    setIsSubmitting(true);
    try {
      // Initialize chart of accounts if needed
      await supabase.rpc("initialize_chart_of_accounts", { _school_id: schoolId });

      const { error } = await supabase.from("expenses").insert({
        school_id: schoolId,
        category_id: expenseForm.category_id || null,
        amount: expenseForm.amount,
        expense_date: expenseForm.expense_date,
        description: expenseForm.description,
        vendor: expenseForm.vendor || null,
        payment_method: expenseForm.payment_method,
        receipt_reference: expenseForm.receipt_reference || null,
        notes: expenseForm.notes || null,
        recorded_by: user.id,
        status: "recorded",
      });
      if (error) throw error;
      toast({ title: "Expense recorded successfully" });
      setIsExpenseDialogOpen(false);
      setExpenseForm({ category_id: "", amount: 0, expense_date: format(new Date(), "yyyy-MM-dd"), description: "", vendor: "", payment_method: "cash", receipt_reference: "", notes: "" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally { setIsSubmitting(false); }
  };

  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from("expense_categories").insert({
        school_id: schoolId, name: categoryForm.name, description: categoryForm.description || null,
      });
      if (error) throw error;
      toast({ title: "Category created" });
      setIsCategoryDialogOpen(false);
      setCategoryForm({ name: "", description: "" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally { setIsSubmitting(false); }
  };

  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const filteredExpenses = expenses.filter(e =>
    e.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.vendor?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Expenses</h1>
            <p className="text-muted-foreground mt-1">Track and manage school expenses.</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline"><FolderPlus className="h-4 w-4 mr-2" />Add Category</Button>
              </DialogTrigger>
              <DialogContent>
                <form onSubmit={handleCategorySubmit}>
                  <DialogHeader><DialogTitle>Add Expense Category</DialogTitle></DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label>Category Name *</Label>
                      <Input value={categoryForm.name} onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })} required />
                    </div>
                    <div className="grid gap-2">
                      <Label>Description</Label>
                      <Input value={categoryForm.description} onChange={e => setCategoryForm({ ...categoryForm, description: e.target.value })} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Create
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
            <Dialog open={isExpenseDialogOpen} onOpenChange={setIsExpenseDialogOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4 mr-2" />Record Expense</Button>
              </DialogTrigger>
              <DialogContent>
                <form onSubmit={handleExpenseSubmit}>
                  <DialogHeader><DialogTitle>Record Expense</DialogTitle><DialogDescription>Enter the expense details.</DialogDescription></DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Category</Label>
                        <Select value={expenseForm.category_id} onValueChange={v => setExpenseForm({ ...expenseForm, category_id: v })}>
                          <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                          <SelectContent>
                            {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label>Amount (US$) *</Label>
                        <Input type="number" step="0.01" value={expenseForm.amount} onChange={e => setExpenseForm({ ...expenseForm, amount: parseFloat(e.target.value) })} required />
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label>Description *</Label>
                      <Input value={expenseForm.description} onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })} required />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Vendor</Label>
                        <Input value={expenseForm.vendor} onChange={e => setExpenseForm({ ...expenseForm, vendor: e.target.value })} />
                      </div>
                      <div className="grid gap-2">
                        <Label>Date</Label>
                        <Input type="date" value={expenseForm.expense_date} onChange={e => setExpenseForm({ ...expenseForm, expense_date: e.target.value })} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Payment Method</Label>
                        <Select value={expenseForm.payment_method} onValueChange={v => setExpenseForm({ ...expenseForm, payment_method: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">Cash</SelectItem>
                            <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                            <SelectItem value="cheque">Cheque</SelectItem>
                            <SelectItem value="mobile_money">Mobile Money</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label>Receipt Reference</Label>
                        <Input value={expenseForm.receipt_reference} onChange={e => setExpenseForm({ ...expenseForm, receipt_reference: e.target.value })} />
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label>Notes</Label>
                      <Textarea value={expenseForm.notes} onChange={e => setExpenseForm({ ...expenseForm, notes: e.target.value })} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Record Expense
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">Total Expenses</p>
            <p className="text-3xl font-bold font-display text-destructive">US${totalExpenses.toFixed(2)}</p>
          </div>
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">This Month</p>
            <p className="text-3xl font-bold font-display">{expenses.filter(e => new Date(e.expense_date).getMonth() === new Date().getMonth()).length}</p>
          </div>
          <div className="stat-card">
            <p className="text-sm text-muted-foreground">Categories</p>
            <p className="text-3xl font-bold font-display">{categories.length}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search expenses..." className="pl-10" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>

          <div className="card-elevated">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></TableCell></TableRow>
                ) : filteredExpenses.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8"><Receipt className="h-12 w-12 mx-auto text-muted-foreground mb-2" /><p className="text-muted-foreground">No expenses recorded</p></TableCell></TableRow>
                ) : filteredExpenses.map(expense => (
                  <TableRow key={expense.id}>
                    <TableCell>{format(new Date(expense.expense_date), "d MMM yyyy")}</TableCell>
                    <TableCell className="font-medium">{expense.description}</TableCell>
                    <TableCell><Badge variant="outline">{expense.expense_categories?.name || "Uncategorized"}</Badge></TableCell>
                    <TableCell>{expense.vendor || "-"}</TableCell>
                    <TableCell className="capitalize">{expense.payment_method.replace("_", " ")}</TableCell>
                    <TableCell className="text-right font-medium text-destructive">US${Number(expense.amount).toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
