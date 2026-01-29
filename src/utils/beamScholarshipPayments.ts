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
    // Skip if student is neither BEAM nor scholarship
    if (!student.is_beam && !student.is_scholarship) {
      return { success: true };
    }

    // Fetch the fee structures for this school
    const { data: feeStructures, error: feeError } = await supabase
      .from("fee_structures")
      .select("id, name, amount")
      .eq("school_id", student.school_id)
      .order("amount", { ascending: false });

    if (feeError) {
      console.error("Error fetching fee structures:", feeError);
      return { success: false, error: feeError.message };
    }

    // If no fee structures exist, skip
    if (!feeStructures || feeStructures.length === 0) {
      console.log("No fee structures found for school, skipping auto-payment generation");
      return { success: true };
    }

    // Get the primary fee (usually tuition - the highest amount)
    const primaryFee = feeStructures[0] as FeeStructure;
    
    // Calculate payment amount based on BEAM or scholarship
    let paymentAmount: number;
    let paymentMethod: string;
    let notes: string;

    if (student.is_beam) {
      // BEAM covers 100% of tuition
      paymentAmount = primaryFee.amount;
      paymentMethod = "beam";
      notes = `BEAM payment for ${student.first_name} ${student.last_name} - 100% coverage`;
    } else {
      // Scholarship covers a percentage
      const percentage = student.scholarship_percentage || 0;
      paymentAmount = (primaryFee.amount * percentage) / 100;
      paymentMethod = "scholarship";
      notes = `Scholarship payment for ${student.first_name} ${student.last_name} - ${percentage}% coverage`;
    }

    // Check if a BEAM/scholarship payment already exists for this student and fee structure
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

    // If payment already exists, don't create a duplicate
    if (existingPayments && existingPayments.length > 0) {
      console.log("BEAM/Scholarship payment already exists for this student and fee structure");
      return { success: true };
    }

    // Generate receipt number with appropriate prefix
    const receiptPrefix = student.is_beam ? "BEAM" : "SCH";
    const receiptNumber = generateReceiptNumber(receiptPrefix);

    // Create the payment record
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
 * Formats payment method for display (used in receipts and UI)
 */
export function formatPaymentMethod(method: string): string {
  const methodMap: Record<string, string> = {
    beam: "BEAM Payment",
    scholarship: "Scholarship Payment",
    cash: "Cash",
    bank_transfer: "Bank Transfer",
    ecocash: "EcoCash",
    onemoney: "OneMoney",
    innbucks: "InnBucks",
    zipit: "ZIPIT",
  };
  
  return methodMap[method] || method.replace("_", " ").toUpperCase();
}
