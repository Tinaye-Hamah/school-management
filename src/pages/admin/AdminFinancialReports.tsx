import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, TrendingDown, DollarSign, BarChart3, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface AccountBalance {
  account_code: string;
  account_name: string;
  account_type: string;
  total_debit: number;
  total_credit: number;
  balance: number;
}

interface JournalEntry {
  id: string;
  entry_number: string | null;
  entry_date: string;
  description: string;
  source_type: string | null;
  is_posted: boolean;
  journal_entry_lines: { account_id: string; debit: number; credit: number; description: string | null; chart_of_accounts: { account_code: string; account_name: string } }[];
}

export default function AdminFinancialReports() {
  const [loading, setLoading] = useState(true);
  const [accountBalances, setAccountBalances] = useState<AccountBalance[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [dateFrom, setDateFrom] = useState(format(new Date(new Date().getFullYear(), 0, 1), "yyyy-MM-dd"));
  const [dateTo, setDateTo] = useState(format(new Date(), "yyyy-MM-dd"));

  const { schoolId } = useAuth();

  const fetchData = async () => {
    if (!schoolId) return;
    setLoading(true);

    // Initialize chart of accounts
    await supabase.rpc("initialize_chart_of_accounts", { _school_id: schoolId });

    // Fetch all accounts
    const { data: accounts } = await supabase
      .from("chart_of_accounts").select("id, account_code, account_name, account_type")
      .eq("school_id", schoolId).eq("is_active", true).order("account_code");

    // Fetch journal entry lines within date range
    const { data: entries } = await supabase
      .from("journal_entries")
      .select("id, entry_number, entry_date, description, source_type, is_posted, journal_entry_lines(account_id, debit, credit, description, chart_of_accounts(account_code, account_name))")
      .eq("school_id", schoolId)
      .gte("entry_date", dateFrom)
      .lte("entry_date", dateTo)
      .order("entry_date", { ascending: false });

    // Calculate balances per account
    const balanceMap: Record<string, { debit: number; credit: number }> = {};
    (entries || []).forEach(entry => {
      (entry.journal_entry_lines || []).forEach((line: any) => {
        if (!balanceMap[line.account_id]) balanceMap[line.account_id] = { debit: 0, credit: 0 };
        balanceMap[line.account_id].debit += Number(line.debit);
        balanceMap[line.account_id].credit += Number(line.credit);
      });
    });

    const balances: AccountBalance[] = (accounts || []).map(acc => {
      const b = balanceMap[acc.id] || { debit: 0, credit: 0 };
      let balance = 0;
      if (acc.account_type === "asset" || acc.account_type === "expense") {
        balance = b.debit - b.credit;
      } else {
        balance = b.credit - b.debit;
      }
      return {
        account_code: acc.account_code, account_name: acc.account_name,
        account_type: acc.account_type, total_debit: b.debit, total_credit: b.credit, balance,
      };
    }).filter(b => b.total_debit > 0 || b.total_credit > 0);

    setAccountBalances(balances);
    setJournalEntries((entries || []) as unknown as JournalEntry[]);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [schoolId, dateFrom, dateTo]);

  const totalIncome = accountBalances.filter(b => b.account_type === "income").reduce((s, b) => s + b.balance, 0);
  const totalExpenses = accountBalances.filter(b => b.account_type === "expense").reduce((s, b) => s + b.balance, 0);
  const netIncome = totalIncome - totalExpenses;

  const sourceTypeLabels: Record<string, string> = {
    payment: "Fee Payment", expense: "Expense", payroll: "Payroll",
    supplier_payment: "Supplier Payment", income: "Other Income", manual: "Manual Entry",
  };

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Financial Reports</h1>
          <p className="text-muted-foreground mt-1">Comprehensive financial overview and reporting.</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Label>From:</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-40" />
          </div>
          <div className="flex items-center gap-2">
            <Label>To:</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-40" />
          </div>
          <Button onClick={fetchData} variant="outline">Refresh</Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <Card><CardContent className="pt-6">
                <div className="flex items-center gap-2 mb-2"><TrendingUp className="h-5 w-5 text-green-600" /><p className="text-sm text-muted-foreground">Total Income</p></div>
                <p className="text-3xl font-bold font-display text-green-600">US${totalIncome.toFixed(2)}</p>
              </CardContent></Card>
              <Card><CardContent className="pt-6">
                <div className="flex items-center gap-2 mb-2"><TrendingDown className="h-5 w-5 text-destructive" /><p className="text-sm text-muted-foreground">Total Expenses</p></div>
                <p className="text-3xl font-bold font-display text-destructive">US${totalExpenses.toFixed(2)}</p>
              </CardContent></Card>
              <Card><CardContent className="pt-6">
                <div className="flex items-center gap-2 mb-2"><DollarSign className="h-5 w-5" /><p className="text-sm text-muted-foreground">Net Income</p></div>
                <p className={`text-3xl font-bold font-display ${netIncome >= 0 ? "text-green-600" : "text-destructive"}`}>US${netIncome.toFixed(2)}</p>
              </CardContent></Card>
            </div>

            <Tabs defaultValue="income_statement">
              <TabsList>
                <TabsTrigger value="income_statement">Income Statement</TabsTrigger>
                <TabsTrigger value="trial_balance">Trial Balance</TabsTrigger>
                <TabsTrigger value="journal">Journal Entries</TabsTrigger>
              </TabsList>

              <TabsContent value="income_statement" className="space-y-4">
                <Card>
                  <CardHeader><CardTitle>Income</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader><TableRow><TableHead>Account</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {accountBalances.filter(b => b.account_type === "income").map(b => (
                          <TableRow key={b.account_code}><TableCell>{b.account_code} - {b.account_name}</TableCell><TableCell className="text-right text-green-600">US${b.balance.toFixed(2)}</TableCell></TableRow>
                        ))}
                        <TableRow className="font-bold border-t-2"><TableCell>Total Income</TableCell><TableCell className="text-right text-green-600">US${totalIncome.toFixed(2)}</TableCell></TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle>Expenses</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader><TableRow><TableHead>Account</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {accountBalances.filter(b => b.account_type === "expense").map(b => (
                          <TableRow key={b.account_code}><TableCell>{b.account_code} - {b.account_name}</TableCell><TableCell className="text-right text-destructive">US${b.balance.toFixed(2)}</TableCell></TableRow>
                        ))}
                        <TableRow className="font-bold border-t-2"><TableCell>Total Expenses</TableCell><TableCell className="text-right text-destructive">US${totalExpenses.toFixed(2)}</TableCell></TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-center text-xl font-bold">
                      <span>Net Income / (Loss)</span>
                      <span className={netIncome >= 0 ? "text-green-600" : "text-destructive"}>US${netIncome.toFixed(2)}</span>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="trial_balance">
                <Card>
                  <CardHeader><CardTitle>Trial Balance</CardTitle><CardDescription>Period: {format(new Date(dateFrom), "d MMM yyyy")} - {format(new Date(dateTo), "d MMM yyyy")}</CardDescription></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Account</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {accountBalances.map(b => (
                          <TableRow key={b.account_code}>
                            <TableCell>{b.account_code}</TableCell>
                            <TableCell>{b.account_name}</TableCell>
                            <TableCell><Badge variant="outline" className="capitalize">{b.account_type}</Badge></TableCell>
                            <TableCell className="text-right">{b.total_debit > 0 ? `US$${b.total_debit.toFixed(2)}` : "-"}</TableCell>
                            <TableCell className="text-right">{b.total_credit > 0 ? `US$${b.total_credit.toFixed(2)}` : "-"}</TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="font-bold border-t-2">
                          <TableCell colSpan={3}>Totals</TableCell>
                          <TableCell className="text-right">US${accountBalances.reduce((s, b) => s + b.total_debit, 0).toFixed(2)}</TableCell>
                          <TableCell className="text-right">US${accountBalances.reduce((s, b) => s + b.total_credit, 0).toFixed(2)}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="journal">
                <Card>
                  <CardHeader><CardTitle>Journal Entries</CardTitle><CardDescription>All transactions for the period</CardDescription></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Entry #</TableHead><TableHead>Description</TableHead><TableHead>Source</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {journalEntries.length === 0 ? (
                          <TableRow><TableCell colSpan={6} className="text-center py-8"><BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-2" /><p className="text-muted-foreground">No journal entries</p></TableCell></TableRow>
                        ) : journalEntries.map(je => (
                          <TableRow key={je.id}>
                            <TableCell>{format(new Date(je.entry_date), "d MMM yyyy")}</TableCell>
                            <TableCell className="font-mono text-sm">{je.entry_number || "-"}</TableCell>
                            <TableCell className="font-medium">{je.description}</TableCell>
                            <TableCell><Badge variant="outline">{sourceTypeLabels[je.source_type || ""] || je.source_type || "Manual"}</Badge></TableCell>
                            <TableCell className="text-right">{je.journal_entry_lines?.reduce((s: number, l: any) => s + Number(l.debit), 0).toFixed(2)}</TableCell>
                            <TableCell className="text-right">{je.journal_entry_lines?.reduce((s: number, l: any) => s + Number(l.credit), 0).toFixed(2)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
