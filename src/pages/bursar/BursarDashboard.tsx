import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { DollarSign, Wallet, Users2, Banknote, TrendingUp, TrendingDown, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface FinancialSummary {
  totalPayments: number;
  totalExpenses: number;
  totalPayroll: number;
  totalIncome: number;
}

export default function BursarDashboard() {
  const [summary, setSummary] = useState<FinancialSummary>({
    totalPayments: 0,
    totalExpenses: 0,
    totalPayroll: 0,
    totalIncome: 0,
  });
  const [loading, setLoading] = useState(true);
  const { schoolId, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSummary = async () => {
      if (!schoolId) return;
      setLoading(true);

      const [paymentsRes, expensesRes, payrollRes, incomeRes] = await Promise.all([
        supabase.from("payments").select("amount").eq("school_id", schoolId),
        supabase.from("expenses").select("amount").eq("school_id", schoolId),
        supabase.from("payroll_records").select("net_salary").eq("school_id", schoolId).eq("status", "paid"),
        supabase.from("income_records").select("amount").eq("school_id", schoolId),
      ]);

      setSummary({
        totalPayments: paymentsRes.data?.reduce((sum, p) => sum + Number(p.amount), 0) || 0,
        totalExpenses: expensesRes.data?.reduce((sum, e) => sum + Number(e.amount), 0) || 0,
        totalPayroll: payrollRes.data?.reduce((sum, p) => sum + Number(p.net_salary), 0) || 0,
        totalIncome: incomeRes.data?.reduce((sum, i) => sum + Number(i.amount), 0) || 0,
      });
      setLoading(false);
    };

    fetchSummary();
  }, [schoolId]);

  const netPosition = summary.totalPayments + summary.totalIncome - summary.totalExpenses - summary.totalPayroll;

  const statCards = [
    {
      title: "Fee Collections",
      value: summary.totalPayments,
      icon: DollarSign,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      title: "Expenses",
      value: summary.totalExpenses,
      icon: Wallet,
      color: "text-red-600",
      bg: "bg-red-50",
    },
    {
      title: "Payroll Paid",
      value: summary.totalPayroll,
      icon: Users2,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "Other Income",
      value: summary.totalIncome,
      icon: Banknote,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
  ];

  const quickActions = [
    { label: "Fee Collection", href: "/admin/finances", icon: DollarSign },
    { label: "Record Expense", href: "/admin/expenses", icon: Wallet },
    { label: "Supplier Payments", href: "/admin/suppliers", icon: TrendingDown },
    { label: "Process Payroll", href: "/admin/payroll", icon: Users2 },
    { label: "Record Income", href: "/admin/income", icon: Banknote },
    { label: "Financial Reports", href: "/admin/financial-reports", icon: TrendingUp },
  ];

  if (loading) {
    return (
      <DashboardLayout role="bursar" userName="Bursar">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="bursar" userName="Bursar">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Finance Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Overview of your school's financial health.
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat) => (
            <Card key={stat.title}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                    <p className="text-2xl font-bold mt-1">
                      ${stat.value.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div className={`p-3 rounded-xl ${stat.bg}`}>
                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Net Position */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Net Financial Position</p>
              <p className={`text-3xl font-bold mt-1 ${netPosition >= 0 ? "text-primary" : "text-destructive"}`}>
                  ${Math.abs(netPosition).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  <span className="text-base font-normal ml-2">
                    {netPosition >= 0 ? "surplus" : "deficit"}
                  </span>
                </p>
              </div>
              {netPosition >= 0 ? (
                <TrendingUp className="h-8 w-8 text-primary" />
              ) : (
                <TrendingDown className="h-8 w-8 text-destructive" />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((action) => (
                <Button
                  key={action.label}
                  variant="outline"
                  className="h-auto py-4 flex flex-col items-center gap-2"
                  onClick={() => navigate(action.href)}
                >
                  <action.icon className="h-5 w-5" />
                  <span>{action.label}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
