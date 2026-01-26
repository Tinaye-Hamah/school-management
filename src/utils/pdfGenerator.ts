import jsPDF from "jspdf";
import { format } from "date-fns";

interface SchoolInfo {
  name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  logo_url?: string | null;
  stamp_url?: string | null;
}

interface StudentInfo {
  student_number: string;
  first_name: string;
  last_name: string;
  class_name?: string;
  parent_name?: string | null;
}

interface PaymentInfo {
  receipt_number: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  fee_name?: string;
}

interface BillInfo {
  fee_name: string;
  original_amount: number;
  discount_amount: number;
  final_amount: number;
  paid_amount: number;
  balance: number;
}

interface SchemeBookInfo {
  week_number: number;
  term: string;
  subject: string;
  topic: string;
  objectives: string | null;
  activities: string | null;
  resources: string | null;
  assessment: string | null;
  class_name?: string;
}

interface TeacherInfo {
  name: string;
}

export async function generateReceiptPDF(
  school: SchoolInfo,
  student: StudentInfo,
  payment: PaymentInfo
): Promise<Blob> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Header with school name
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text(school.name, pageWidth / 2, y, { align: "center" });
  y += 8;

  // School address
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  if (school.address) {
    doc.text(school.address, pageWidth / 2, y, { align: "center" });
    y += 5;
  }
  if (school.phone || school.email) {
    const contactInfo = [school.phone, school.email].filter(Boolean).join(" | ");
    doc.text(contactInfo, pageWidth / 2, y, { align: "center" });
    y += 5;
  }

  y += 10;

  // Receipt title
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("OFFICIAL RECEIPT", pageWidth / 2, y, { align: "center" });
  y += 15;

  // Receipt details box
  doc.setDrawColor(200);
  doc.setLineWidth(0.5);
  doc.rect(15, y, pageWidth - 30, 80);

  y += 10;
  const leftCol = 25;
  const rightCol = pageWidth / 2 + 10;

  // Left column
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Receipt No:", leftCol, y);
  doc.setFont("helvetica", "normal");
  doc.text(payment.receipt_number || "N/A", leftCol + 35, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.text("Date:", leftCol, y);
  doc.setFont("helvetica", "normal");
  doc.text(format(new Date(payment.payment_date), "d MMMM yyyy"), leftCol + 35, y);
  y += 15;

  doc.setFont("helvetica", "bold");
  doc.text("Student Name:", leftCol, y);
  doc.setFont("helvetica", "normal");
  doc.text(`${student.first_name} ${student.last_name}`, leftCol + 35, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.text("Student No:", leftCol, y);
  doc.setFont("helvetica", "normal");
  doc.text(student.student_number, leftCol + 35, y);
  y += 8;

  if (student.class_name) {
    doc.setFont("helvetica", "bold");
    doc.text("Class:", leftCol, y);
    doc.setFont("helvetica", "normal");
    doc.text(student.class_name, leftCol + 35, y);
    y += 8;
  }

  y += 10;

  // Payment details
  doc.setFont("helvetica", "bold");
  doc.text("Payment For:", leftCol, y);
  doc.setFont("helvetica", "normal");
  doc.text(payment.fee_name || "School Fees", leftCol + 35, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.text("Amount Paid:", leftCol, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(`US$${payment.amount.toFixed(2)}`, leftCol + 35, y);
  y += 8;

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Payment Method:", leftCol, y);
  doc.setFont("helvetica", "normal");
  doc.text(payment.payment_method.replace("_", " ").toUpperCase(), leftCol + 40, y);

  y += 25;

  // Footer
  doc.setFontSize(9);
  doc.setFont("helvetica", "italic");
  doc.text("This is a computer-generated receipt.", pageWidth / 2, y, { align: "center" });
  y += 5;
  doc.text("Thank you for your payment.", pageWidth / 2, y, { align: "center" });

  return doc.output("blob");
}

export async function generateStatementPDF(
  school: SchoolInfo,
  student: StudentInfo,
  bills: BillInfo[],
  termName?: string
): Promise<Blob> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Header
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text(school.name, pageWidth / 2, y, { align: "center" });
  y += 8;

  if (school.address) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(school.address, pageWidth / 2, y, { align: "center" });
    y += 5;
  }
  if (school.phone || school.email) {
    const contactInfo = [school.phone, school.email].filter(Boolean).join(" | ");
    doc.setFontSize(10);
    doc.text(contactInfo, pageWidth / 2, y, { align: "center" });
    y += 5;
  }

  y += 10;

  // Statement title
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("STATEMENT OF ACCOUNT", pageWidth / 2, y, { align: "center" });
  y += 8;

  if (termName) {
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text(termName, pageWidth / 2, y, { align: "center" });
    y += 5;
  }

  doc.setFontSize(10);
  doc.text(`Generated: ${format(new Date(), "d MMMM yyyy")}`, pageWidth / 2, y, { align: "center" });
  y += 15;

  // Student info
  doc.setFont("helvetica", "bold");
  doc.text("Student:", 20, y);
  doc.setFont("helvetica", "normal");
  doc.text(`${student.first_name} ${student.last_name} (${student.student_number})`, 50, y);
  y += 7;

  if (student.class_name) {
    doc.setFont("helvetica", "bold");
    doc.text("Class:", 20, y);
    doc.setFont("helvetica", "normal");
    doc.text(student.class_name, 50, y);
    y += 7;
  }

  if (student.parent_name) {
    doc.setFont("helvetica", "bold");
    doc.text("Parent:", 20, y);
    doc.setFont("helvetica", "normal");
    doc.text(student.parent_name, 50, y);
    y += 7;
  }

  y += 10;

  // Table header
  const colX = [20, 80, 110, 140, 170];
  doc.setFillColor(240, 240, 240);
  doc.rect(15, y - 4, pageWidth - 30, 10, "F");
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Fee Description", colX[0], y);
  doc.text("Amount", colX[1], y);
  doc.text("Discount", colX[2], y);
  doc.text("Paid", colX[3], y);
  doc.text("Balance", colX[4], y);
  y += 12;

  // Table rows
  doc.setFont("helvetica", "normal");
  let totalOriginal = 0;
  let totalDiscount = 0;
  let totalPaid = 0;
  let totalBalance = 0;

  for (const bill of bills) {
    doc.text(bill.fee_name.substring(0, 30), colX[0], y);
    doc.text(`$${bill.original_amount.toFixed(2)}`, colX[1], y);
    doc.text(`$${bill.discount_amount.toFixed(2)}`, colX[2], y);
    doc.text(`$${bill.paid_amount.toFixed(2)}`, colX[3], y);
    doc.text(`$${bill.balance.toFixed(2)}`, colX[4], y);
    
    totalOriginal += bill.original_amount;
    totalDiscount += bill.discount_amount;
    totalPaid += bill.paid_amount;
    totalBalance += bill.balance;
    
    y += 8;

    // Check for page break
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
  }

  // Totals row
  y += 5;
  doc.setDrawColor(100);
  doc.line(15, y - 3, pageWidth - 15, y - 3);
  
  doc.setFont("helvetica", "bold");
  doc.text("TOTALS", colX[0], y);
  doc.text(`$${totalOriginal.toFixed(2)}`, colX[1], y);
  doc.text(`$${totalDiscount.toFixed(2)}`, colX[2], y);
  doc.text(`$${totalPaid.toFixed(2)}`, colX[3], y);
  
  // Highlight balance
  if (totalBalance > 0) {
    doc.setTextColor(180, 0, 0);
  } else {
    doc.setTextColor(0, 128, 0);
  }
  doc.text(`$${totalBalance.toFixed(2)}`, colX[4], y);
  doc.setTextColor(0, 0, 0);

  y += 15;

  // Summary box
  doc.setFillColor(245, 245, 245);
  doc.rect(pageWidth - 85, y, 70, 25, "F");
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Balance Due:", pageWidth - 80, y + 10);
  
  if (totalBalance > 0) {
    doc.setTextColor(180, 0, 0);
  } else {
    doc.setTextColor(0, 128, 0);
  }
  doc.setFontSize(14);
  doc.text(`US$${totalBalance.toFixed(2)}`, pageWidth - 80, y + 20);
  doc.setTextColor(0, 0, 0);

  y += 40;

  // Footer note
  doc.setFontSize(9);
  doc.setFont("helvetica", "italic");
  doc.text("Please make payment before the due date to avoid service interruption.", 20, y);

  return doc.output("blob");
}

export async function generateSchemeBookPDF(
  school: SchoolInfo,
  teacher: TeacherInfo,
  schemes: SchemeBookInfo[],
  className?: string
): Promise<Blob> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 20;

  // Group schemes by week
  const groupedSchemes = schemes.reduce((acc, scheme) => {
    const key = `Week ${scheme.week_number}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(scheme);
    return acc;
  }, {} as Record<string, SchemeBookInfo[]>);

  // Header
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(school.name, pageWidth / 2, y, { align: "center" });
  y += 8;

  if (school.address) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(school.address, pageWidth / 2, y, { align: "center" });
    y += 5;
  }

  y += 10;

  // Title
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("SCHEME OF WORK", pageWidth / 2, y, { align: "center" });
  y += 10;

  // Teacher and class info
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`Teacher: ${teacher.name}`, 20, y);
  if (className) {
    doc.text(`Class: ${className}`, pageWidth - 80, y);
  }
  y += 6;
  doc.text(`Generated: ${format(new Date(), "d MMMM yyyy")}`, 20, y);
  y += 15;

  // Draw each week
  for (const [weekLabel, weekSchemes] of Object.entries(groupedSchemes)) {
    // Check for page break
    if (y > pageHeight - 80) {
      // Add stamp before page break if school has one
      if (school.stamp_url) {
        await addStampToPage(doc, school.stamp_url, pageWidth, pageHeight);
      }
      doc.addPage();
      y = 20;
    }

    // Week header
    doc.setFillColor(230, 230, 250);
    doc.rect(15, y - 4, pageWidth - 30, 10, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(weekLabel, 20, y + 2);
    doc.text(weekSchemes[0]?.term || "", pageWidth - 40, y + 2, { align: "right" });
    y += 15;

    for (const scheme of weekSchemes) {
      // Subject and Topic
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(`${scheme.subject}: ${scheme.topic}`, 20, y);
      y += 7;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);

      // Objectives
      if (scheme.objectives) {
        doc.setFont("helvetica", "bold");
        doc.text("Objectives:", 20, y);
        doc.setFont("helvetica", "normal");
        const objLines = doc.splitTextToSize(scheme.objectives, pageWidth - 60);
        doc.text(objLines, 45, y);
        y += objLines.length * 5 + 3;
      }

      // Activities
      if (scheme.activities) {
        doc.setFont("helvetica", "bold");
        doc.text("Activities:", 20, y);
        doc.setFont("helvetica", "normal");
        const actLines = doc.splitTextToSize(scheme.activities, pageWidth - 60);
        doc.text(actLines, 45, y);
        y += actLines.length * 5 + 3;
      }

      // Resources
      if (scheme.resources) {
        doc.setFont("helvetica", "bold");
        doc.text("Resources:", 20, y);
        doc.setFont("helvetica", "normal");
        doc.text(scheme.resources.substring(0, 80), 45, y);
        y += 7;
      }

      // Assessment
      if (scheme.assessment) {
        doc.setFont("helvetica", "bold");
        doc.text("Assessment:", 20, y);
        doc.setFont("helvetica", "normal");
        doc.text(scheme.assessment.substring(0, 80), 50, y);
        y += 7;
      }

      y += 5;

      // Check for page break
      if (y > pageHeight - 60) {
        if (school.stamp_url) {
          await addStampToPage(doc, school.stamp_url, pageWidth, pageHeight);
        }
        doc.addPage();
        y = 20;
      }
    }

    // Add separator line after each week
    doc.setDrawColor(200);
    doc.line(15, y, pageWidth - 15, y);
    y += 10;
  }

  // Add stamp to last page
  if (school.stamp_url) {
    await addStampToPage(doc, school.stamp_url, pageWidth, pageHeight);
  }

  // Footer on last page
  y = pageHeight - 30;
  doc.setFontSize(9);
  doc.setFont("helvetica", "italic");
  doc.text("This is an official school document.", pageWidth / 2, y, { align: "center" });

  return doc.output("blob");
}

async function addStampToPage(doc: jsPDF, stampUrl: string, pageWidth: number, pageHeight: number): Promise<void> {
  try {
    const response = await fetch(stampUrl);
    if (!response.ok) return;
    
    const blob = await response.blob();
    const reader = new FileReader();
    
    await new Promise<void>((resolve) => {
      reader.onload = () => {
        try {
          const imgData = reader.result as string;
          // Add stamp in bottom right corner
          doc.addImage(imgData, "PNG", pageWidth - 50, pageHeight - 50, 35, 35);
        } catch {
          // Ignore image loading errors
        }
        resolve();
      };
      reader.onerror = () => resolve();
      reader.readAsDataURL(blob);
    });
  } catch {
    // Ignore errors when loading stamp
  }
}

export function downloadPDF(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
