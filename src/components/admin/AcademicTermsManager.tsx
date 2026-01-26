import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Calendar, Play, Loader2, AlertCircle, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface AcademicTerm {
  id: string;
  name: string;
  academic_year: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  billing_generated: boolean;
}

export function AcademicTermsManager() {
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activatingTerm, setActivatingTerm] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "Term 1",
    academic_year: new Date().getFullYear().toString(),
    start_date: "",
    end_date: "",
  });

  const { toast } = useToast();
  const { schoolId } = useAuth();

  const fetchTerms = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    const { data, error } = await supabase
      .from("academic_terms")
      .select("*")
      .eq("school_id", schoolId)
      .order("academic_year", { ascending: false })
      .order("name");

    if (error) {
      console.error("Error:", error);
    } else {
      setTerms(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTerms();
  }, [schoolId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    
    setIsSubmitting(true);

    try {
      const { error } = await supabase.from("academic_terms").insert({
        school_id: schoolId,
        name: formData.name,
        academic_year: formData.academic_year,
        start_date: formData.start_date,
        end_date: formData.end_date,
        is_active: false,
        billing_generated: false,
      });

      if (error) throw error;
      toast({ title: "Academic term created" });
      setIsDialogOpen(false);
      setFormData({
        name: "Term 1",
        academic_year: new Date().getFullYear().toString(),
        start_date: "",
        end_date: "",
      });
      fetchTerms();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const activateTerm = async (termId: string) => {
    if (!schoolId) return;
    
    setActivatingTerm(termId);

    try {
      // Deactivate all other terms for this school
      await supabase
        .from("academic_terms")
        .update({ is_active: false })
        .eq("school_id", schoolId);

      // Activate the selected term
      const { error } = await supabase
        .from("academic_terms")
        .update({ is_active: true })
        .eq("id", termId);

      if (error) throw error;

      // Check if billing needs to be generated
      const term = terms.find(t => t.id === termId);
      if (term && !term.billing_generated) {
        // Generate bills for all students
        await generateTermBills(termId);
      }

      toast({ title: "Term activated successfully" });
      fetchTerms();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setActivatingTerm(null);
    }
  };

  const generateTermBills = async (termId: string) => {
    if (!schoolId) return;

    // Get all fee structures for this school
    const { data: feeStructures } = await supabase
      .from("fee_structures")
      .select("*")
      .eq("school_id", schoolId);

    // Get all active students
    const { data: students } = await supabase
      .from("students")
      .select("id, is_beam, is_scholarship, scholarship_percentage")
      .eq("school_id", schoolId)
      .eq("status", "active");

    if (!feeStructures || !students) return;

    // Create bills for each student
    const bills = students.flatMap(student => 
      feeStructures.map(fee => {
        let discountAmount = 0;
        let finalAmount = Number(fee.amount);

        // BEAM students get 100% discount on tuition
        if (student.is_beam && fee.name.toLowerCase().includes("tuition")) {
          discountAmount = Number(fee.amount);
          finalAmount = 0;
        }
        // Scholarship students get percentage discount
        else if (student.is_scholarship && student.scholarship_percentage > 0) {
          discountAmount = Number(fee.amount) * (student.scholarship_percentage / 100);
          finalAmount = Number(fee.amount) - discountAmount;
        }

        return {
          school_id: schoolId,
          student_id: student.id,
          term_id: termId,
          fee_structure_id: fee.id,
          original_amount: Number(fee.amount),
          discount_amount: discountAmount,
          final_amount: finalAmount,
          paid_amount: 0,
          status: "pending",
        };
      })
    );

    if (bills.length > 0) {
      const { error } = await supabase
        .from("student_bills")
        .insert(bills);

      if (error) {
        console.error("Error generating bills:", error);
      }
    }

    // Mark term as billing generated
    await supabase
      .from("academic_terms")
      .update({ billing_generated: true })
      .eq("id", termId);

    toast({ 
      title: "Term bills generated", 
      description: `Created ${bills.length} bills for ${students.length} students.` 
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Academic Terms</CardTitle>
            <CardDescription>
              Manage academic terms and auto-billing. Activating a term will generate bills for all students.
            </CardDescription>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Term
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>Add Academic Term</DialogTitle>
                  <DialogDescription>
                    Create a new academic term for billing and attendance.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Term Name</Label>
                      <Select
                        value={formData.name}
                        onValueChange={(v) => setFormData({ ...formData, name: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Term 1">Term 1</SelectItem>
                          <SelectItem value="Term 2">Term 2</SelectItem>
                          <SelectItem value="Term 3">Term 3</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Academic Year</Label>
                      <Input
                        value={formData.academic_year}
                        onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                        placeholder="2024"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Start Date</Label>
                      <Input
                        type="date"
                        value={formData.start_date}
                        onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>End Date</Label>
                      <Input
                        type="date"
                        value={formData.end_date}
                        onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Create Term
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : terms.length === 0 ? (
          <div className="text-center py-8">
            <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No academic terms created</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Term</TableHead>
                <TableHead>Academic Year</TableHead>
                <TableHead>Start Date</TableHead>
                <TableHead>End Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Billing</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {terms.map((term) => (
                <TableRow key={term.id}>
                  <TableCell className="font-medium">{term.name}</TableCell>
                  <TableCell>{term.academic_year}</TableCell>
                  <TableCell>{format(new Date(term.start_date), "d MMM yyyy")}</TableCell>
                  <TableCell>{format(new Date(term.end_date), "d MMM yyyy")}</TableCell>
                  <TableCell>
                    {term.is_active ? (
                      <Badge className="bg-green-600">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {term.billing_generated ? (
                      <Badge variant="outline" className="text-green-600">
                        <Check className="h-3 w-3 mr-1" />
                        Generated
                      </Badge>
                    ) : (
                      <Badge variant="outline">Pending</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {!term.is_active && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" disabled={activatingTerm === term.id}>
                            {activatingTerm === term.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <Play className="h-4 w-4 mr-2" />
                                Activate
                              </>
                            )}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Activate {term.name} {term.academic_year}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              <div className="space-y-2">
                                <p>This will:</p>
                                <ul className="list-disc list-inside space-y-1">
                                  <li>Deactivate the current term</li>
                                  <li>Set this term as the active term</li>
                                  {!term.billing_generated && (
                                    <li className="text-amber-600 font-medium">
                                      <AlertCircle className="h-4 w-4 inline mr-1" />
                                      Generate bills for all students based on fee structures
                                    </li>
                                  )}
                                </ul>
                              </div>
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => activateTerm(term.id)}>
                              Activate Term
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                    {term.is_active && (
                      <Badge className="bg-green-600">Current Term</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
