import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Plus, MessageSquare, Send, Loader2, Bell, Users, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface Announcement {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  send_sms: boolean;
  sms_sent_at: string | null;
  created_at: string;
}

interface TeacherMessage {
  id: string;
  title: string;
  content: string;
  send_sms: boolean;
  sms_sent_at: string | null;
  created_at: string;
}

interface SchoolInfo {
  sms_quota: number;
  sms_used: number;
}

export default function AdminCommunication() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [teacherMessages, setTeacherMessages] = useState<TeacherMessage[]>([]);
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isTeacherDialogOpen, setIsTeacherDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    content: "",
    target_audience: "all",
    send_sms: false,
  });

  const [teacherFormData, setTeacherFormData] = useState({
    title: "",
    content: "",
    send_sms: false,
  });

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const fetchData = async () => {
    if (!schoolId) return;
    
    setLoading(true);

    // Fetch school SMS info
    const { data: schoolData } = await supabase
      .from("schools")
      .select("sms_quota, sms_used")
      .eq("id", schoolId)
      .single();
    
    if (schoolData) {
      setSchoolInfo({
        sms_quota: schoolData.sms_quota || 100,
        sms_used: schoolData.sms_used || 0,
      });
    }

    // Fetch announcements
    const { data: announcementsData, error } = await supabase
      .from("announcements")
      .select("*")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error:", error);
    } else {
      setAnnouncements(announcementsData || []);
    }

    // Fetch teacher messages
    const { data: messagesData } = await supabase
      .from("teacher_messages")
      .select("*")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    setTeacherMessages(messagesData || []);

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [schoolId]);

  const smsRemaining = schoolInfo ? schoolInfo.sms_quota - schoolInfo.sms_used : 0;
  const smsExhausted = smsRemaining <= 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;

    if (formData.send_sms && smsExhausted) {
      toast({
        title: "Insufficient SMS",
        description: "Your school has exhausted its SMS quota. Contact admin to increase.",
        variant: "destructive",
      });
      return;
    }
    
    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.from("announcements").insert({
        school_id: schoolId,
        title: formData.title,
        content: formData.content,
        target_audience: formData.target_audience,
        send_sms: formData.send_sms,
        created_by: user.id,
      }).select().single();

      if (error) throw error;

      if (formData.send_sms) {
        toast({
          title: "Announcement created",
          description: "SMS notifications will be sent to recipients.",
        });
      } else {
        toast({ title: "Announcement posted successfully" });
      }

      setIsDialogOpen(false);
      setFormData({ title: "", content: "", target_audience: "all", send_sms: false });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTeacherMessageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;

    if (teacherFormData.send_sms && smsExhausted) {
      toast({
        title: "Insufficient SMS",
        description: "Your school has exhausted its SMS quota. Contact admin to increase.",
        variant: "destructive",
      });
      return;
    }
    
    setIsSubmitting(true);

    try {
      const { error } = await supabase.from("teacher_messages").insert({
        school_id: schoolId,
        title: teacherFormData.title,
        content: teacherFormData.content,
        send_sms: teacherFormData.send_sms,
        sender_id: user.id,
      });

      if (error) throw error;

      if (teacherFormData.send_sms) {
        toast({
          title: "Message sent to teachers",
          description: "SMS notifications will be sent.",
        });
      } else {
        toast({ title: "Message posted to teacher portal" });
      }

      setIsTeacherDialogOpen(false);
      setTeacherFormData({ title: "", content: "", send_sms: false });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getAudienceBadge = (audience: string) => {
    const colors: Record<string, "default" | "secondary" | "outline"> = {
      all: "default",
      teachers: "secondary",
      parents: "outline",
    };
    return <Badge variant={colors[audience] || "outline"}>{audience}</Badge>;
  };

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Communication</h1>
            <p className="text-muted-foreground mt-1">
              Send announcements and SMS notifications.
            </p>
          </div>
        </div>

        {/* SMS Quota Warning */}
        {smsExhausted && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Your school has exhausted its SMS quota ({schoolInfo?.sms_quota || 0} SMS). 
              Contact the system administrator to increase your quota.
            </AlertDescription>
          </Alert>
        )}

        {/* SMS Info Card */}
        <div className="card-elevated p-6 border-l-4 border-primary">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <Bell className="h-6 w-6 text-primary mt-0.5" />
              <div>
                <h3 className="font-semibold">SMS Status</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {smsRemaining} of {schoolInfo?.sms_quota || 0} SMS remaining this month
                </p>
              </div>
            </div>
            <Badge variant={smsExhausted ? "destructive" : smsRemaining < 20 ? "secondary" : "default"}>
              {smsExhausted ? "Exhausted" : `${smsRemaining} left`}
            </Badge>
          </div>
        </div>

        <Tabs defaultValue="announcements">
          <TabsList>
            <TabsTrigger value="announcements">
              <MessageSquare className="h-4 w-4 mr-2" />
              General Announcements
            </TabsTrigger>
            <TabsTrigger value="teachers">
              <Users className="h-4 w-4 mr-2" />
              Teacher Messages
            </TabsTrigger>
          </TabsList>

          <TabsContent value="announcements" className="space-y-4 mt-4">
            <div className="flex justify-end">
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    New Announcement
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <form onSubmit={handleSubmit}>
                    <DialogHeader>
                      <DialogTitle>Create Announcement</DialogTitle>
                      <DialogDescription>
                        Send announcements to teachers or parents.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label>Title *</Label>
                        <Input
                          value={formData.title}
                          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                          placeholder="Announcement title"
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Message *</Label>
                        <Textarea
                          value={formData.content}
                          onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                          placeholder="Write your announcement here..."
                          rows={4}
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Target Audience</Label>
                        <Select
                          value={formData.target_audience}
                          onValueChange={(v) => setFormData({ ...formData, target_audience: v })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Everyone</SelectItem>
                            <SelectItem value="teachers">Teachers Only</SelectItem>
                            <SelectItem value="parents">Parents Only</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="sms"
                          checked={formData.send_sms}
                          onCheckedChange={(checked) => 
                            setFormData({ ...formData, send_sms: checked as boolean })
                          }
                          disabled={smsExhausted}
                        />
                        <Label htmlFor="sms" className="cursor-pointer">
                          Also send as SMS {smsExhausted && "(Quota exhausted)"}
                        </Label>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 mr-2" />
                        )}
                        Send Announcement
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {/* Announcements Table */}
            <div className="card-elevated">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Audience</TableHead>
                    <TableHead>SMS</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                      </TableCell>
                    </TableRow>
                  ) : announcements.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8">
                        <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">No announcements yet</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    announcements.map((announcement) => (
                      <TableRow key={announcement.id}>
                        <TableCell className="font-medium">{announcement.title}</TableCell>
                        <TableCell className="max-w-xs truncate">{announcement.content}</TableCell>
                        <TableCell>{getAudienceBadge(announcement.target_audience)}</TableCell>
                        <TableCell>
                          {announcement.send_sms ? (
                            <Badge variant="secondary">
                              {announcement.sms_sent_at ? "Sent" : "Pending"}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {format(new Date(announcement.created_at), "MMM d, yyyy")}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="teachers" className="space-y-4 mt-4">
            <div className="flex justify-end">
              <Dialog open={isTeacherDialogOpen} onOpenChange={setIsTeacherDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Message Teachers
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <form onSubmit={handleTeacherMessageSubmit}>
                    <DialogHeader>
                      <DialogTitle>Send Message to Teachers</DialogTitle>
                      <DialogDescription>
                        This message will appear on all teacher portals.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label>Title *</Label>
                        <Input
                          value={teacherFormData.title}
                          onChange={(e) => setTeacherFormData({ ...teacherFormData, title: e.target.value })}
                          placeholder="Message title"
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Message *</Label>
                        <Textarea
                          value={teacherFormData.content}
                          onChange={(e) => setTeacherFormData({ ...teacherFormData, content: e.target.value })}
                          placeholder="Write your message here..."
                          rows={4}
                          required
                        />
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="teacherSms"
                          checked={teacherFormData.send_sms}
                          onCheckedChange={(checked) => 
                            setTeacherFormData({ ...teacherFormData, send_sms: checked as boolean })
                          }
                          disabled={smsExhausted}
                        />
                        <Label htmlFor="teacherSms" className="cursor-pointer">
                          Also send as SMS to teachers {smsExhausted && "(Quota exhausted)"}
                        </Label>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 mr-2" />
                        )}
                        Send to Teachers
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {/* Teacher Messages Table */}
            <div className="card-elevated">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>SMS</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                      </TableCell>
                    </TableRow>
                  ) : teacherMessages.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8">
                        <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">No teacher messages yet</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    teacherMessages.map((msg) => (
                      <TableRow key={msg.id}>
                        <TableCell className="font-medium">{msg.title}</TableCell>
                        <TableCell className="max-w-xs truncate">{msg.content}</TableCell>
                        <TableCell>
                          {msg.send_sms ? (
                            <Badge variant="secondary">
                              {msg.sms_sent_at ? "Sent" : "Pending"}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {format(new Date(msg.created_at), "MMM d, yyyy")}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
