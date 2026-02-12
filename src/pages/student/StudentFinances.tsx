import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

export default function StudentFinances() {
  const { user } = useAuth();
  const [bills, setBills] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;

      const { data: access } = await supabase
        .from("student_access")
        .select("student_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!access) { setLoading(false); return; }

      const [billsRes, paymentsRes] = await Promise.all([
        supabase.from("student_bills").select("*, academic_terms(name)").eq("student_id", access.student_id).order("created_at", { ascending: false }),
        supabase.from("payments").select("*").eq("student_id", access.student_id).order("payment_date", { ascending: false }),
      ]);

      setBills(billsRes.data || []);
      setPayments(paymentsRes.data || []);
      setLoading(false);
    };
    fetchData();
  }, [user]);

  if (loading) {
    return (
      <DashboardLayout role="student" userName="Student">
        <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>
      </DashboardLayout>
    );
  }

  const totalBalance = bills.reduce((sum, b) => sum + (Number(b.balance) || 0), 0);

  return (
    <DashboardLayout role="student" userName="Student">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">My Finances</h1>
          <p className="text-muted-foreground mt-1">View your fee balances and payment history</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Outstanding Balance: ${totalBalance.toFixed(2)}</CardTitle>
          </CardHeader>
          <CardContent>
            {bills.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No bills found.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Term</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bills.map(b => (
                    <TableRow key={b.id}>
                      <TableCell>{b.academic_terms?.name || "-"}</TableCell>
                      <TableCell>${Number(b.final_amount).toFixed(2)}</TableCell>
                      <TableCell>${Number(b.paid_amount || 0).toFixed(2)}</TableCell>
                      <TableCell className="font-semibold">${Number(b.balance || 0).toFixed(2)}</TableCell>
                      <TableCell>
                        <Badge variant={b.status === "paid" ? "default" : "secondary"}>
                          {b.status || "pending"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No payments recorded.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Receipt #</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map(p => (
                    <TableRow key={p.id}>
                      <TableCell>{new Date(p.payment_date).toLocaleDateString()}</TableCell>
                      <TableCell>${Number(p.amount).toFixed(2)}</TableCell>
                      <TableCell>{p.payment_method || "-"}</TableCell>
                      <TableCell>{p.receipt_number || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
