import { useState, useRef } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Upload, FileSpreadsheet, Loader2, Check, X, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import * as XLSX from "xlsx";
import { generateBeamScholarshipPayment } from "@/utils/beamScholarshipPayments";

interface ClassOption {
  id: string;
  name: string;
  grade_level: string;
}

interface ParsedStudent {
  first_name: string;
  last_name: string;
  gender?: string;
  date_of_birth?: string;
  parent_name?: string;
  parent_phone?: string;
  is_beam?: boolean;
  is_scholarship?: boolean;
  scholarship_percentage?: number;
  valid: boolean;
  error?: string;
}

interface BulkStudentUploadProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classes: ClassOption[];
  onSuccess: () => void;
}

export function BulkStudentUpload({ open, onOpenChange, classes, onSuccess }: BulkStudentUploadProps) {
  const [step, setStep] = useState<"upload" | "preview" | "importing">("upload");
  const [selectedClass, setSelectedClass] = useState("");
  const [parsedData, setParsedData] = useState<ParsedStudent[]>([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const downloadTemplate = () => {
    const headers = "first_name,last_name,gender,date_of_birth,parent_name,parent_phone,is_beam,is_scholarship,scholarship_percentage";
    const example = "John,Doe,male,2010-05-15,Jane Doe,+263771234567,false,false,0";
    const content = `${headers}\n${example}`;
    
    const blob = new Blob([content], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "student_upload_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Helper to parse various date formats into YYYY-MM-DD
  const parseDate = (dateValue: any): string | undefined => {
    if (!dateValue) return undefined;
    
    // If it's an Excel serial number (number type)
    if (typeof dateValue === 'number') {
      const excelEpoch = new Date(1899, 11, 30);
      const date = new Date(excelEpoch.getTime() + dateValue * 86400000);
      return date.toISOString().split('T')[0];
    }
    
    const dateStr = String(dateValue).trim();
    if (!dateStr) return undefined;
    
    // Try parsing DD/MM/YYYY or D/M/YYYY format
    const ddmmyyyy = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (ddmmyyyy) {
      const [, day, month, year] = ddmmyyyy;
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    
    // Try parsing YYYY-MM-DD format (already correct)
    const yyyymmdd = dateStr.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (yyyymmdd) {
      const [, year, month, day] = yyyymmdd;
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    
    // Try parsing MM/DD/YYYY format
    const mmddyyyy = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (mmddyyyy) {
      // Assume DD/MM/YYYY for non-US format (already handled above)
      return undefined;
    }
    
    return undefined;
  };

  const parseRows = (rows: Record<string, any>[]): ParsedStudent[] => {
    return rows.map((row) => {
      // Normalize keys to lowercase and trim
      const normalizedRow: Record<string, any> = {};
      Object.keys(row).forEach((key) => {
        normalizedRow[key.toLowerCase().trim()] = row[key];
      });

      const parsedDob = parseDate(normalizedRow.date_of_birth);
      const beamValue = String(normalizedRow.is_beam ?? "").toLowerCase();
      const scholarshipValue = String(normalizedRow.is_scholarship ?? "").toLowerCase();

      const student: ParsedStudent = {
        first_name: String(normalizedRow.first_name ?? "").trim(),
        last_name: String(normalizedRow.last_name ?? "").trim(),
        gender: String(normalizedRow.gender ?? "").trim() || undefined,
        date_of_birth: parsedDob,
        parent_name: String(normalizedRow.parent_name ?? "").trim() || undefined,
        parent_phone: String(normalizedRow.parent_phone ?? "").trim() || undefined,
        is_beam: beamValue === "true" || beamValue === "1" || beamValue === "yes",
        is_scholarship: scholarshipValue === "true" || scholarshipValue === "1" || scholarshipValue === "yes",
        scholarship_percentage: parseFloat(String(normalizedRow.scholarship_percentage ?? "0")) || 0,
        valid: true,
      };

      // Validation
      if (!student.first_name || !student.last_name) {
        student.valid = false;
        student.error = "First name and last name are required";
      }

      return student;
    }).filter(s => s.first_name || s.last_name); // Filter out completely empty rows
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileExtension = file.name.split('.').pop()?.toLowerCase();

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        if (fileExtension === 'csv') {
          // Parse CSV
          const text = event.target?.result as string;
          const lines = text.trim().split("\n");
          const headers = lines[0].toLowerCase().split(",").map(h => h.trim());
          
          const rows = lines.slice(1).map((line) => {
            const values = line.split(",").map(v => v.trim());
            const row: Record<string, string> = {};
            headers.forEach((h, i) => {
              row[h] = values[i] || "";
            });
            return row;
          });
          
          const parsed = parseRows(rows);
          setParsedData(parsed);
          setStep("preview");
        } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
          // Parse Excel
          const data = new Uint8Array(event.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet);
          
          const parsed = parseRows(jsonData);
          setParsedData(parsed);
          setStep("preview");
        } else {
          toast({
            title: "Invalid file format",
            description: "Please upload a CSV or Excel file (.csv, .xlsx, .xls)",
            variant: "destructive",
          });
        }
      } catch (error: any) {
        toast({
          title: "Error parsing file",
          description: error.message || "Could not parse the uploaded file",
          variant: "destructive",
        });
      }
    };

    if (fileExtension === 'csv') {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  };

  const handleImport = async () => {
    if (!schoolId || !selectedClass || !user) return;

    const validStudents = parsedData.filter(s => s.valid);
    if (validStudents.length === 0) {
      toast({ title: "No valid students to import", variant: "destructive" });
      return;
    }

    setImporting(true);
    setStep("importing");
    
    let imported = 0;
    let paymentsGenerated = 0;
    const errors: string[] = [];

    for (const student of validStudents) {
      try {
        // Generate student number
        const year = new Date().getFullYear().toString().slice(-2);
        const { count } = await supabase
          .from("students")
          .select("*", { count: "exact", head: true })
          .eq("school_id", schoolId);
        
        const studentNumber = `STU-${year}-${((count || 0) + imported + 1).toString().padStart(4, "0")}`;

        const { data: newStudent, error } = await supabase.from("students").insert({
          school_id: schoolId,
          class_id: selectedClass,
          student_number: studentNumber,
          first_name: student.first_name,
          last_name: student.last_name,
          gender: student.gender,
          date_of_birth: student.date_of_birth,
          parent_name: student.parent_name,
          parent_phone: student.parent_phone,
          is_beam: student.is_beam,
          is_scholarship: student.is_scholarship,
          scholarship_percentage: student.scholarship_percentage,
          status: "active",
        }).select().single();

        if (error) {
          errors.push(`${student.first_name} ${student.last_name}: ${error.message}`);
        } else {
          imported++;
          
          // Auto-generate payment for BEAM/scholarship students
          if (newStudent && (student.is_beam || student.is_scholarship)) {
            const paymentResult = await generateBeamScholarshipPayment(
              {
                id: newStudent.id,
                school_id: schoolId,
                first_name: student.first_name,
                last_name: student.last_name,
                is_beam: student.is_beam || false,
                is_scholarship: student.is_scholarship || false,
                scholarship_percentage: student.scholarship_percentage || 0,
              },
              user.id
            );
            
            if (paymentResult.success) {
              paymentsGenerated++;
            }
          }
        }
      } catch (err: any) {
        errors.push(`${student.first_name} ${student.last_name}: ${err.message}`);
      }

      setImportProgress(Math.round((imported / validStudents.length) * 100));
    }

    setImporting(false);

    if (errors.length > 0) {
      toast({
        title: "Import completed with errors",
        description: `${imported} students imported, ${errors.length} failed.${paymentsGenerated > 0 ? ` ${paymentsGenerated} BEAM/Scholarship payments generated.` : ""}`,
        variant: "destructive",
      });
    } else {
      const paymentMsg = paymentsGenerated > 0 ? ` ${paymentsGenerated} BEAM/Scholarship payments auto-generated.` : "";
      toast({
        title: "Import successful",
        description: `${imported} students imported successfully.${paymentMsg}`,
      });
    }

    onSuccess();
    resetDialog();
  };

  const resetDialog = () => {
    setStep("upload");
    setSelectedClass("");
    setParsedData([]);
    setImportProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onOpenChange(false);
  };

  const validCount = parsedData.filter(s => s.valid).length;
  const invalidCount = parsedData.filter(s => !s.valid).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Bulk Student Upload</DialogTitle>
          <DialogDescription>
            Upload a CSV file to import multiple students at once.
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-6 py-4">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label>Select Class *</Label>
                <Select value={selectedClass} onValueChange={setSelectedClass}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select target class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} ({c.grade_level})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Download Template</p>
                    <p className="text-sm text-muted-foreground">
                      Use our CSV template to format your student data correctly
                    </p>
                  </div>
                </div>
                <Button variant="outline" onClick={downloadTemplate}>
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              </div>

              <div 
                className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary hover:bg-muted/30 transition-colors"
                onClick={() => selectedClass && fileInputRef.current?.click()}
              >
                <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-lg font-medium mb-2">Upload CSV or Excel File</p>
                <p className="text-sm text-muted-foreground mb-4">
                  Click here to select a file (.csv, .xlsx, .xls)
                </p>
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={!selectedClass}
                />
                <Button variant="outline" disabled={!selectedClass} type="button">
                  <Upload className="h-4 w-4 mr-2" />
                  Choose File
                </Button>
                {!selectedClass && (
                  <p className="text-sm text-amber-600 mt-4">
                    Please select a class first
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {step === "preview" && (
          <div className="flex-1 overflow-hidden flex flex-col space-y-4">
            <div className="flex items-center gap-4">
              <Badge variant="default" className="bg-green-600">
                <Check className="h-3 w-3 mr-1" />
                {validCount} Valid
              </Badge>
              {invalidCount > 0 && (
                <Badge variant="destructive">
                  <X className="h-3 w-3 mr-1" />
                  {invalidCount} Invalid
                </Badge>
              )}
            </div>

            <div className="flex-1 overflow-auto border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>First Name</TableHead>
                    <TableHead>Last Name</TableHead>
                    <TableHead>Gender</TableHead>
                    <TableHead>DOB</TableHead>
                    <TableHead>Parent</TableHead>
                    <TableHead>BEAM</TableHead>
                    <TableHead>Scholarship</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedData.map((student, index) => (
                    <TableRow key={index} className={!student.valid ? "bg-red-50" : ""}>
                      <TableCell>
                        {student.valid ? (
                          <Check className="h-4 w-4 text-green-600" />
                        ) : (
                          <span title={student.error}>
                            <X className="h-4 w-4 text-red-600" />
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{student.first_name}</TableCell>
                      <TableCell>{student.last_name}</TableCell>
                      <TableCell className="capitalize">{student.gender || "-"}</TableCell>
                      <TableCell>{student.date_of_birth || "-"}</TableCell>
                      <TableCell>{student.parent_name || "-"}</TableCell>
                      <TableCell>
                        {student.is_beam && <Badge variant="secondary">BEAM</Badge>}
                      </TableCell>
                      <TableCell>
                        {student.is_scholarship && (
                          <Badge variant="secondary">{student.scholarship_percentage}%</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {step === "importing" && (
          <div className="py-12 text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <div>
              <p className="text-lg font-medium">Importing Students...</p>
              <p className="text-muted-foreground">{importProgress}% complete</p>
            </div>
            <div className="w-full max-w-xs mx-auto bg-muted rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all"
                style={{ width: `${importProgress}%` }}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          {step === "upload" && (
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          )}
          {step === "preview" && (
            <>
              <Button variant="outline" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button onClick={handleImport} disabled={validCount === 0}>
                Import {validCount} Students
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
