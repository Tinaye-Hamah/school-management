import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Send, Loader2, Phone, CheckCircle, XCircle, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface Class {
  id: string;
  name: string;
  grade_level: string;
}

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  parent_name: string | null;
  parent_phone: string | null;
}

interface SmsLog {
  id: string;
  recipient_name: string | null;
  recipient_phone: string;
  message: string;
  status: string | null;
  created_at: string;
}

export default function TeacherCommunication() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [smsLogs, setSmsLogs] = useState<SmsLog[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [message, setMessage] = useState("");
  const [channel, setChannel] = useState<"sms" | "whatsapp">("sms");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [schoolName, setSchoolName] = useState("Your School");

  const { toast } = useToast();
  const { user, schoolId } = useAuth();

  useEffect(() => {
    const fetchData = async () => {
      if (!user || !schoolId) return;
      setLoading(true);

      // Fetch school name
      const { data: school } = await supabase
        .from("schools")
        .select("name")
        .eq("id", schoolId)
        .single();

      if (school) setSchoolName(school.name);

      // Fetch teacher's classes
      const { data: classesData } = await supabase
        .from("classes")
        .select("id, name, grade_level")
        .eq("school_id", schoolId)
        .eq("teacher_id", user.id);

      setClasses(classesData || []);

      // Fetch recent SMS logs for this teacher's school
      const { data: logs } = await supabase
        .from("sms_logs")
        .select("id, recipient_name, recipient_phone, message, status, created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(20);

      setSmsLogs(logs || []);
      setLoading(false);
    };

    fetchData();
  }, [user, schoolId]);

  useEffect(() => {
    const fetchStudents = async () => {
      if (!selectedClass) {
        setStudents([]);
        return;
      }

      const { data } = await supabase
        .from("students")
        .select("id, first_name, last_name, parent_name, parent_phone")
        .eq("class_id", selectedClass)
        .eq("status", "active");

      setStudents(data || []);
    };

    fetchStudents();
  }, [selectedClass]);

  const handleSendMessage = async () => {
    if (!user || !schoolId || !selectedClass || !message.trim()) {
      toast({
        title: "Missing information",
        description: "Please select a class and enter a message.",
        variant: "destructive",
      });
      return;
    }

    const recipients = students
      .filter((s) => s.parent_phone)
      .map((s) => ({
        phone: s.parent_phone!,
        name: s.parent_name || `Parent of ${s.first_name}`,
        student_id: s.id,
      }));

    if (recipients.length === 0) {
      toast({
        title: "No recipients",
        description: "No students in this class have parent phone numbers.",
        variant: "destructive",
      });
      return;
    }

    setSending(true);

    try {
      const { data, error } = await supabase.functions.invoke("send-parent-message", {
        body: {
          school_id: schoolId,
          recipients,
          message: message.trim(),
          channel,
        },
      });

      if (error) throw error;

      toast({
        title: "Messages sent!",
        description: `Successfully sent to ${data.success} parents. ${data.failed > 0 ? `${data.failed} failed.` : ""}`,
      });

      setMessage("");
      
      // Refresh logs
      const { data: logs } = await supabase
        .from("sms_logs")
        .select("id, recipient_name, recipient_phone, message, status, created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(20);

      setSmsLogs(logs || []);
    } catch (error: any) {
      toast({
        title: "Error sending messages",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "sent":
        return <Badge variant="outline" className="text-green-600 border-green-600"><CheckCircle className="h-3 w-3 mr-1" />Sent</Badge>;
      case "failed":
        return <Badge variant="outline" className="text-destructive border-destructive"><XCircle className="h-3 w-3 mr-1" />Failed</Badge>;
      default:
        return <Badge variant="outline" className="text-yellow-600 border-yellow-600"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
    }
  };

  return (
    <DashboardLayout role="teacher" schoolName={schoolName}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Parent Communication</h1>
          <p className="text-muted-foreground mt-1">
            Send one-way messages to parents (SMS/WhatsApp). Parents cannot reply.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Send Message Form */}
          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" />
                Send Message
              </CardTitle>
              <CardDescription>
                Compose a message to send to all parents in a class.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label>Select Class</Label>
                <Select value={selectedClass} onValueChange={setSelectedClass}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id}>
                        {cls.grade_level} - {cls.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {classes.length === 0 && !loading && (
                  <p className="text-sm text-muted-foreground">
                    No classes assigned to you.
                  </p>
                )}
              </div>

              {selectedClass && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Phone className="h-4 w-4" />
                  <span>
                    {students.filter((s) => s.parent_phone).length} of {students.length} students have parent phone numbers
                  </span>
                </div>
              )}

              <div className="grid gap-2">
                <Label>Channel</Label>
                <Select value={channel} onValueChange={(v) => setChannel(v as "sms" | "whatsapp")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label>Message</Label>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type your message here..."
                  rows={4}
                  maxLength={500}
                />
                <p className="text-xs text-muted-foreground text-right">
                  {message.length}/500 characters
                </p>
              </div>

              <Button
                onClick={handleSendMessage}
                disabled={sending || !selectedClass || !message.trim()}
                className="w-full"
              >
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Send to Parents
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Recent Messages */}
          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Recent Messages
              </CardTitle>
              <CardDescription>
                History of sent messages
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : smsLogs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No messages sent yet</p>
                </div>
              ) : (
                <div className="max-h-[400px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Recipient</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {smsLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{log.recipient_name || "Unknown"}</p>
                              <p className="text-xs text-muted-foreground">{log.recipient_phone}</p>
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(log.status)}</TableCell>
                          <TableCell className="text-xs">
                            {format(new Date(log.created_at), "MMM d, HH:mm")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
