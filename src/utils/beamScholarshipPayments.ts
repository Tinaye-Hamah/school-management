import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

interface StudentData {
  id: string;
  school_id: string;
  first_name: string;
  last_name: string;
  is_beam: boolean;
  is_scholarship: boolean;
  scholarship_percentage: number;
}

interface FeeStructure {
  id: string;
  name: string;
  amount: number;
}

/**
 * Generates a unique receipt number for BEAM/Scholarship payments
 */
function generateReceiptNumber(prefix: string): string {
  const date = format(new Date(), "yyyyMMdd");
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
  return `${prefix}-${date}-${random}`;
}

/**
 * Auto-generates payments for BEAM or Scholarship students
 * This function is called when a student is created or updated with BEAM/scholarship status
 */
export async function generateBeamScholarshipPayment(
  student: StudentData,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!student.is_beam && !student.is_scholarship) {
      return { success: true };
    }

    const { data: feeStructures, error: feeError } = await supabase
      .from("fee_structures")
      .select("id, name, amount")
      .eq("school_id", student.school_id)
      .order("amount", { ascending: false });

    if (feeError) {
      console.error("Error fetching fee structures:", feeError);
      return { success: false, error: feeError.message };
    }

    if (!feeStructures || feeStructures.length === 0) {
      console.log("No fee structures found for school, skipping auto-payment generation");
      return { success: true };
    }

    const primaryFee = feeStructures[0] as FeeStructure;
    
    let paymentAmount: number;
    let paymentMethod: string;
    let notes: string;

    if (student.is_beam) {
      paymentAmount = primaryFee.amount;
      paymentMethod = "beam";
      notes = `BEAM payment for ${student.first_name} ${student.last_name} - 100% coverage`;
    } else {
      const percentage = student.scholarship_percentage || 0;
      paymentAmount = (primaryFee.amount * percentage) / 100;
      paymentMethod = "scholarship";
      notes = `Scholarship payment for ${student.first_name} ${student.last_name} - ${percentage}% coverage`;
    }

    const { data: existingPayments, error: existingError } = await supabase
      .from("payments")
      .select("id")
      .eq("student_id", student.id)
      .eq("fee_structure_id", primaryFee.id)
      .in("payment_method", ["beam", "scholarship"]);

    if (existingError) {
      console.error("Error checking existing payments:", existingError);
      return { success: false, error: existingError.message };
    }

    if (existingPayments && existingPayments.length > 0) {
      console.log("BEAM/Scholarship payment already exists for this student and fee structure");
      return { success: true };
    }

    const receiptPrefix = student.is_beam ? "BEAM" : "SCH";
    const receiptNumber = generateReceiptNumber(receiptPrefix);

    const { error: insertError } = await supabase.from("payments").insert({
      school_id: student.school_id,
      student_id: student.id,
      fee_structure_id: primaryFee.id,
      amount: paymentAmount,
      payment_method: paymentMethod,
      receipt_number: receiptNumber,
      status: "paid",
      notes: notes,
      recorded_by: userId,
      payment_date: format(new Date(), "yyyy-MM-dd"),
    });

    if (insertError) {
      console.error("Error creating BEAM/Scholarship payment:", insertError);
      return { success: false, error: insertError.message };
    }

    console.log(`Auto-generated ${paymentMethod} payment: ${receiptNumber} for US$${paymentAmount}`);
    return { success: true };
  } catch (error: any) {
    console.error("Unexpected error in generateBeamScholarshipPayment:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Formats payment method for display (used in receipts and UI).
 * Covers all Zimbabwean payment channels.
 */
export function formatPaymentMethod(method: string): string {
  const methodMap: Record<string, string> = {
    beam: "BEAM Payment",
    scholarship: "Scholarship Payment",
    cash: "Cash",
    bank_transfer: "Bank Transfer",
    bank_deposit: "Bank Deposit",
    ecocash: "EcoCash",
    onemoney: "OneMoney",
    innbucks: "InnBucks",
    telecash: "TeleCash",
    zipit: "ZIPIT",
    mukuru: "Mukuru",
    pos: "POS",
    cheque: "Cheque",
    zig_cash: "ZiG Cash",
    mobile_money: "Mobile Money",
  };
  
  return methodMap[method] || method.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}
