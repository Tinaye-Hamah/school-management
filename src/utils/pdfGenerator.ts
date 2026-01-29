import jsPDF from "jspdf";
import { format } from "date-fns";
import { formatPaymentMethod } from "./beamScholarshipPayments";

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
  notes: string | null;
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
  // Receipt size: 80mm width (thermal receipt), dynamic height
  const receiptWidth = 80; // mm
  const receiptHeight = 150; // mm - will be trimmed based on content
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [receiptWidth, receiptHeight]
  });
  
  const pageWidth = receiptWidth;
  const margin = 5;
  let y = 8;

  // Header with school name
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  const schoolName = doc.splitTextToSize(school.name, pageWidth - margin * 2);
  doc.text(schoolName, pageWidth / 2, y, { align: "center" });
  y += schoolName.length * 5;

  // School address
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  if (school.address) {
    const address = doc.splitTextToSize(school.address, pageWidth - margin * 2);
    doc.text(address, pageWidth / 2, y, { align: "center" });
    y += address.length * 3;
  }
  if (school.phone || school.email) {
    const contactInfo = [school.phone, school.email].filter(Boolean).join(" | ");
    doc.text(contactInfo, pageWidth / 2, y, { align: "center" });
    y += 4;
  }

  // Divider line
  y += 2;
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  // Receipt title
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("RECEIPT", pageWidth / 2, y, { align: "center" });
  y += 6;

  // Receipt number and date
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.text(`No: ${payment.receipt_number || "N/A"}`, margin, y);
  doc.text(format(new Date(payment.payment_date), "dd/MM/yyyy"), pageWidth - margin, y, { align: "right" });
  y += 5;

  // Divider
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineDashPattern([], 0);
  y += 4;

  // Student info
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("Student:", margin, y);
  doc.setFont("helvetica", "normal");
  doc.text(`${student.first_name} ${student.last_name}`, margin + 18, y);
  y += 4;

  doc.setFont("helvetica", "bold");
  doc.text("ID:", margin, y);
  doc.setFont("helvetica", "normal");
  doc.text(student.student_number, margin + 18, y);
  y += 4;

  if (student.class_name) {
    doc.setFont("helvetica", "bold");
    doc.text("Class:", margin, y);
    doc.setFont("helvetica", "normal");
    doc.text(student.class_name, margin + 18, y);
    y += 4;
  }

  // Divider
  y += 2;
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineDashPattern([], 0);
  y += 4;

  // Payment details
  doc.setFont("helvetica", "bold");
  doc.text("For:", margin, y);
  doc.setFont("helvetica", "normal");
  const feeName = payment.fee_name || "School Fees";
  doc.text(feeName, margin + 18, y);
  y += 4;

  doc.setFont("helvetica", "bold");
  doc.text("Method:", margin, y);
  doc.setFont("helvetica", "normal");
  doc.text(formatPaymentMethod(payment.payment_method), margin + 18, y);
  y += 6;

  // Amount box
  doc.setFillColor(240, 240, 240);
  doc.rect(margin, y, pageWidth - margin * 2, 10, 'F');
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("AMOUNT PAID", pageWidth / 2, y + 4, { align: "center" });
  doc.setFontSize(12);
  doc.text(`US$ ${payment.amount.toFixed(2)}`, pageWidth / 2, y + 9, { align: "center" });
  y += 14;

  // Footer
  doc.setFontSize(6);
  doc.setFont("helvetica", "italic");
  doc.text("Computer generated receipt", pageWidth / 2, y, { align: "center" });
  y += 3;
  doc.text("Thank you for your payment", pageWidth / 2, y, { align: "center" });
  y += 5;

  // Final divider
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineDashPattern([], 0);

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
  const doc = new jsPDF({ orientation: "landscape" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 20;

  // Group schemes by subject, then sort by week
  const groupedBySubject = schemes.reduce((acc, scheme) => {
    const key = scheme.subject;
    if (!acc[key]) acc[key] = [];
    acc[key].push(scheme);
    return acc;
  }, {} as Record<string, SchemeBookInfo[]>);

  // Sort each subject's schemes by week number
  Object.keys(groupedBySubject).forEach(subject => {
    groupedBySubject[subject].sort((a, b) => a.week_number - b.week_number);
  });

  const subjects = Object.keys(groupedBySubject).sort();
  let isFirstSubject = true;

  for (const subject of subjects) {
    const subjectSchemes = groupedBySubject[subject];
    
    // Add new page for each subject (except first)
    if (!isFirstSubject) {
      if (school.stamp_url) {
        await addStampToPage(doc, school.stamp_url, pageWidth, pageHeight);
      }
      doc.addPage();
      y = 20;
    }
    isFirstSubject = false;

    // === HEADER SECTION ===
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(school.name.toUpperCase(), pageWidth / 2, y, { align: "center" });
    y += 7;

    if (school.address) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(school.address, pageWidth / 2, y, { align: "center" });
      y += 5;
    }

    y += 5;

    // Title
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("SCHEME OF WORK", pageWidth / 2, y, { align: "center" });
    y += 10;

    // Info row
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    
    const term = subjectSchemes[0]?.term || "Term 1";
    const classInfo = subjectSchemes[0]?.class_name || className || "";
    
    // Left side info
    doc.setFont("helvetica", "bold");
    doc.text("Subject:", 20, y);
    doc.setFont("helvetica", "normal");
    doc.text(subject, 42, y);
    
    doc.setFont("helvetica", "bold");
    doc.text("Class:", 100, y);
    doc.setFont("helvetica", "normal");
    doc.text(classInfo, 118, y);
    
    doc.setFont("helvetica", "bold");
    doc.text("Term:", 170, y);
    doc.setFont("helvetica", "normal");
    doc.text(term, 188, y);
    
    doc.setFont("helvetica", "bold");
    doc.text("Teacher:", 220, y);
    doc.setFont("helvetica", "normal");
    doc.text(teacher.name, 245, y);
    y += 12;

    // === TABLE SECTION ===
    const margins = { left: 10, right: 10 };
    const tableWidth = pageWidth - margins.left - margins.right;
    
    // Column widths (proportional) - Week, Topic, Objectives, Activities, Comments
    const colWidths = {
      week: 20,
      topic: 55,
      objectives: 70,
      activities: 70,
      comments: tableWidth - 20 - 55 - 70 - 70
    };
    
    const colX = {
      week: margins.left,
      topic: margins.left + colWidths.week,
      objectives: margins.left + colWidths.week + colWidths.topic,
      activities: margins.left + colWidths.week + colWidths.topic + colWidths.objectives,
      comments: margins.left + colWidths.week + colWidths.topic + colWidths.objectives + colWidths.activities
    };

    // Table header
    const headerHeight = 10;
    doc.setFillColor(70, 130, 180); // Steel blue
    doc.setDrawColor(50, 50, 50);
    doc.setLineWidth(0.3);
    doc.rect(margins.left, y, tableWidth, headerHeight, "FD");
    
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    
    const headerY = y + 7;
    doc.text("WEEK", colX.week + 2, headerY);
    doc.text("TOPIC/CONTENT", colX.topic + 2, headerY);
    doc.text("OBJECTIVES", colX.objectives + 2, headerY);
    doc.text("ACTIVITIES", colX.activities + 2, headerY);
    doc.text("TEACHER'S COMMENT", colX.comments + 2, headerY);
    
    // Draw vertical lines in header
    doc.setDrawColor(255, 255, 255);
    doc.line(colX.topic, y, colX.topic, y + headerHeight);
    doc.line(colX.objectives, y, colX.objectives, y + headerHeight);
    doc.line(colX.activities, y, colX.activities, y + headerHeight);
    doc.line(colX.comments, y, colX.comments, y + headerHeight);
    
    y += headerHeight;
    doc.setTextColor(0, 0, 0);
    doc.setDrawColor(150, 150, 150);

    // Helper function to wrap text properly within cell bounds
    const wrapText = (text: string, maxWidth: number): string[] => {
      if (!text || text.trim() === "") return ["-"];
      const lines = doc.splitTextToSize(text, maxWidth - 4);
      return lines;
    };

    // Table rows
    for (let i = 0; i < subjectSchemes.length; i++) {
      const scheme = subjectSchemes[i];
      const isEvenRow = i % 2 === 0;
      
      // Calculate row height based on content with proper padding
      doc.setFontSize(8);
      const cellPadding = 4;
      const lineHeight = 3.5;
      
      const topicLines = wrapText(scheme.topic || "", colWidths.topic);
      const objectivesLines = wrapText(scheme.objectives || "", colWidths.objectives);
      const activitiesLines = wrapText(scheme.activities || "", colWidths.activities);
      const commentsLines = wrapText(scheme.notes || "", colWidths.comments);
      
      const maxLines = Math.max(
        topicLines.length, 
        objectivesLines.length, 
        activitiesLines.length, 
        commentsLines.length,
        1
      );
      const rowHeight = Math.max(maxLines * lineHeight + cellPadding * 2, 12);

      // Check for page break
      if (y + rowHeight > pageHeight - 25) {
        // Draw bottom border before page break
        doc.setDrawColor(50, 50, 50);
        doc.line(margins.left, y, margins.left + tableWidth, y);
        
        if (school.stamp_url) {
          await addStampToPage(doc, school.stamp_url, pageWidth, pageHeight);
        }
        doc.addPage();
        y = 15;
        
        // Repeat header on new page
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text(`${subject} - ${term} (continued)`, pageWidth / 2, y, { align: "center" });
        y += 8;
        
        // Repeat table header
        doc.setFillColor(70, 130, 180);
        doc.setDrawColor(50, 50, 50);
        doc.rect(margins.left, y, tableWidth, headerHeight, "FD");
        
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        
        const contHeaderY = y + 7;
        doc.text("WEEK", colX.week + 2, contHeaderY);
        doc.text("TOPIC/CONTENT", colX.topic + 2, contHeaderY);
        doc.text("OBJECTIVES", colX.objectives + 2, contHeaderY);
        doc.text("ACTIVITIES", colX.activities + 2, contHeaderY);
        doc.text("TEACHER'S COMMENT", colX.comments + 2, contHeaderY);
        
        doc.setDrawColor(255, 255, 255);
        doc.line(colX.topic, y, colX.topic, y + headerHeight);
        doc.line(colX.objectives, y, colX.objectives, y + headerHeight);
        doc.line(colX.activities, y, colX.activities, y + headerHeight);
        doc.line(colX.comments, y, colX.comments, y + headerHeight);
        
        y += headerHeight;
        doc.setTextColor(0, 0, 0);
        doc.setDrawColor(150, 150, 150);
      }

      // Row background
      if (isEvenRow) {
        doc.setFillColor(248, 248, 255);
        doc.rect(margins.left, y, tableWidth, rowHeight, "F");
      }

      // Row border
      doc.setDrawColor(200, 200, 200);
      doc.rect(margins.left, y, tableWidth, rowHeight);
      
      // Vertical cell dividers
      doc.line(colX.topic, y, colX.topic, y + rowHeight);
      doc.line(colX.objectives, y, colX.objectives, y + rowHeight);
      doc.line(colX.activities, y, colX.activities, y + rowHeight);
      doc.line(colX.comments, y, colX.comments, y + rowHeight);

      // Cell content with proper vertical centering
      const textY = y + cellPadding + 2;
      
      // Week number - centered
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text(`${scheme.week_number}`, colX.week + colWidths.week / 2, y + rowHeight / 2 + 1, { align: "center" });
      
      // Other columns - left aligned with padding
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(topicLines, colX.topic + 2, textY);
      doc.text(objectivesLines, colX.objectives + 2, textY);
      doc.text(activitiesLines, colX.activities + 2, textY);
      doc.text(commentsLines, colX.comments + 2, textY);

      y += rowHeight;
    }

    // Bottom border of table
    doc.setDrawColor(50, 50, 50);
    doc.setLineWidth(0.5);
    doc.line(margins.left, y, margins.left + tableWidth, y);

    y += 12;

    // Footer info
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    doc.text(`Generated on: ${format(new Date(), "d MMMM yyyy")}`, margins.left, y);
    doc.text("Official School Document", pageWidth - margins.right, y, { align: "right" });
  }

  // Add stamp to last page
  if (school.stamp_url) {
    await addStampToPage(doc, school.stamp_url, pageWidth, pageHeight);
  }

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
