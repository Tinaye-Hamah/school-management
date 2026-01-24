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
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, MessageSquare, Send, Loader2, Bell } from "lucide-react";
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

export default function AdminCommunication() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    content: "",
    target_audience: "all",
    send_sms: false,
  });

  const { toast } = useToast();
  const { schoolId, user } = useAuth();

  const fetchAnnouncements = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    const { data, error } = await supabase
      .from("announcements")
      .select("*")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error:", error);
    } else {
      setAnnouncements(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAnnouncements();
  }, [schoolId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !user) return;
    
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

      // If SMS is enabled, we would trigger SMS sending here via edge function
      if (formData.send_sms) {
        toast({
          title: "Announcement created",
          description: "SMS notifications will be sent to recipients.",
        });
        
        // Call SMS edge function (to be implemented)
        // await supabase.functions.invoke('send-sms', { body: { announcement_id: data.id } });
      } else {
        toast({ title: "Announcement posted successfully" });
      }

      setIsDialogOpen(false);
      setFormData({ title: "", content: "", target_audience: "all", send_sms: false });
      fetchAnnouncements();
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
                    />
                    <Label htmlFor="sms" className="cursor-pointer">
                      Also send as SMS (charges may apply)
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

        {/* Info Card */}
        <div className="card-elevated p-6 border-l-4 border-primary">
          <div className="flex items-start gap-4">
            <Bell className="h-6 w-6 text-primary mt-0.5" />
            <div>
              <h3 className="font-semibold">SMS Integration</h3>
              <p className="text-sm text-muted-foreground mt-1">
                To enable SMS notifications, configure your SMS provider API key in the settings.
                SMS messages will be sent to phone numbers registered for parents and teachers.
              </p>
            </div>
          </div>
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
      </div>
    </DashboardLayout>
  );
}
