import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Building2, Upload, Loader2, Save, Calendar, GraduationCap, Quote, BookOpen, Users, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { AcademicTermsManager } from "@/components/admin/AcademicTermsManager";
import { StudentPromotionManager } from "@/components/admin/StudentPromotionManager";
import { BursarManagement } from "@/components/admin/BursarManagement";

const CURRICULA_OPTIONS = [
  { value: "ZIMSEC", label: "ZIMSEC", description: "Zimbabwe School Examinations Council" },
  { value: "Cambridge", label: "Cambridge", description: "Cambridge International Examinations" },
  { value: "HEXCO", label: "HEXCO", description: "Higher Education Examinations Council" },
];

interface SchoolInfo {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  principal_name: string | null;
  logo_url: string | null;
  stamp_url: string | null;
  level: string;
  motto: string | null;
  curricula: string[] | null;
  student_portal_enabled: boolean | null;
}

export default function AdminSettings() {
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingStamp, setUploadingStamp] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    principal_name: "",
    level: "combined",
    motto: "",
    curricula: ["ZIMSEC"] as string[],
    student_portal_enabled: false,
  });

  const { toast } = useToast();
  const { schoolId } = useAuth();

  const fetchSchool = async () => {
    if (!schoolId) return;
    
    setLoading(true);
    const { data, error } = await supabase
      .from("schools")
      .select("*")
      .eq("id", schoolId)
      .maybeSingle();

    if (error) {
      console.error("Error:", error);
    } else if (data) {
      setSchool(data);
      setFormData({
        name: data.name,
        address: data.address || "",
        phone: data.phone || "",
        email: data.email || "",
        principal_name: data.principal_name || "",
        level: data.level,
        motto: data.motto || "",
        curricula: (data as any).curricula || ["ZIMSEC"],
        student_portal_enabled: (data as any).student_portal_enabled || false,
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSchool();
  }, [schoolId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    
    setSaving(true);

    try {
      const { error } = await supabase
        .from("schools")
        .update({
          name: formData.name,
          address: formData.address || null,
          phone: formData.phone || null,
          email: formData.email || null,
          principal_name: formData.principal_name || null,
          level: formData.level as "primary" | "secondary" | "combined",
          motto: formData.motto || null,
          curricula: formData.curricula,
          student_portal_enabled: formData.student_portal_enabled,
        } as any)
        .eq("id", schoolId);

      if (error) throw error;
      toast({ title: "School information updated" });
      fetchSchool();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (file: File, type: "logo" | "stamp") => {
    if (!schoolId) return;

    const setUploading = type === "logo" ? setUploadingLogo : setUploadingStamp;
    setUploading(true);

    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${schoolId}/${type}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("school-assets")
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("school-assets")
        .getPublicUrl(fileName);

      const updateField = type === "logo" ? "logo_url" : "stamp_url";
      const { error: updateError } = await supabase
        .from("schools")
        .update({ [updateField]: publicUrl })
        .eq("id", schoolId);

      if (updateError) throw updateError;

      toast({ title: `${type === "logo" ? "Logo" : "Stamp"} uploaded successfully` });
      fetchSchool();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout role="admin" userName="School Admin">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="admin" userName="School Admin">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">School Settings</h1>
          <p className="text-muted-foreground mt-1">
            Manage your school's information and academic configuration.
          </p>
        </div>

        <Tabs defaultValue="general">
          <TabsList>
            <TabsTrigger value="general">
              <Building2 className="h-4 w-4 mr-2" />
              General
            </TabsTrigger>
            <TabsTrigger value="terms">
              <Calendar className="h-4 w-4 mr-2" />
              Academic Terms
            </TabsTrigger>
            <TabsTrigger value="promotion">
              <GraduationCap className="h-4 w-4 mr-2" />
              Student Promotion
            </TabsTrigger>
            <TabsTrigger value="curriculum">
              <BookOpen className="h-4 w-4 mr-2" />
              Curriculum
            </TabsTrigger>
            <TabsTrigger value="portal">
              <Users className="h-4 w-4 mr-2" />
              Student Portal
            </TabsTrigger>
            <TabsTrigger value="bursar">
              <Shield className="h-4 w-4 mr-2" />
              Bursar
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-6 mt-6">
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <CardTitle>School Information</CardTitle>
                    <CardDescription>
                      Update your school's basic information.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSave} className="space-y-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="grid gap-2">
                          <Label>School Name *</Label>
                          <Input
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            required
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>School Level</Label>
                          <Select
                            value={formData.level}
                            onValueChange={(v) => setFormData({ ...formData, level: v })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="primary">Primary</SelectItem>
                              <SelectItem value="secondary">Secondary</SelectItem>
                              <SelectItem value="combined">Combined</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label>School Head / Principal Name</Label>
                        <Input
                          value={formData.principal_name}
                          onChange={(e) => setFormData({ ...formData, principal_name: e.target.value })}
                        />
                      </div>
                      
                      {/* School Motto */}
                      <div className="grid gap-2">
                        <Label className="flex items-center gap-2">
                          <Quote className="h-4 w-4" />
                          School Motto
                        </Label>
                        <Input
                          value={formData.motto}
                          onChange={(e) => setFormData({ ...formData, motto: e.target.value })}
                          placeholder="Enter your school motto..."
                        />
                        <p className="text-xs text-muted-foreground">
                          The motto will be displayed in the header and on official documents.
                        </p>
                      </div>

                      <div className="grid gap-2">
                        <Label>Address</Label>
                        <Textarea
                          value={formData.address}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                          rows={2}
                        />
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="grid gap-2">
                          <Label>Phone Number</Label>
                          <Input
                            value={formData.phone}
                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            placeholder="+263..."
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>Email</Label>
                          <Input
                            type="email"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          />
                        </div>
                      </div>
                      <Button type="submit" disabled={saving}>
                        {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        <Save className="h-4 w-4 mr-2" />
                        Save Changes
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>School Logo</CardTitle>
                    <CardDescription>
                      Upload your school's logo for documents.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {school?.logo_url && (
                      <div className="w-32 h-32 mx-auto bg-muted rounded-lg overflow-hidden">
                        <img
                          src={school.logo_url}
                          alt="School Logo"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                    <div className="flex justify-center">
                      <Label className="cursor-pointer">
                        <div className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-muted transition-colors">
                          {uploadingLogo ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Upload className="h-4 w-4" />
                          )}
                          <span>{school?.logo_url ? "Change Logo" : "Upload Logo"}</span>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFileUpload(file, "logo");
                          }}
                          disabled={uploadingLogo}
                        />
                      </Label>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>School Stamp</CardTitle>
                    <CardDescription>
                      Upload your school's official stamp.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {school?.stamp_url && (
                      <div className="w-32 h-32 mx-auto bg-muted rounded-lg overflow-hidden">
                        <img
                          src={school.stamp_url}
                          alt="School Stamp"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                    <div className="flex justify-center">
                      <Label className="cursor-pointer">
                        <div className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-muted transition-colors">
                          {uploadingStamp ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Upload className="h-4 w-4" />
                          )}
                          <span>{school?.stamp_url ? "Change Stamp" : "Upload Stamp"}</span>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFileUpload(file, "stamp");
                          }}
                          disabled={uploadingStamp}
                        />
                      </Label>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="terms" className="mt-6">
            <AcademicTermsManager />
          </TabsContent>

          <TabsContent value="curriculum" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Curriculum Configuration</CardTitle>
                <CardDescription>
                  Select which curricula your school offers. This affects subject management, grading scales, and report card generation.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4">
                  {CURRICULA_OPTIONS.map((curr) => (
                    <div key={curr.value} className="flex items-start space-x-3 p-4 rounded-lg border">
                      <Checkbox
                        id={`curr-${curr.value}`}
                        checked={formData.curricula.includes(curr.value)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFormData({ ...formData, curricula: [...formData.curricula, curr.value] });
                          } else {
                            if (formData.curricula.length <= 1) return; // Must have at least one
                            setFormData({ ...formData, curricula: formData.curricula.filter(c => c !== curr.value) });
                          }
                        }}
                      />
                      <div>
                        <Label htmlFor={`curr-${curr.value}`} className="font-semibold cursor-pointer">{curr.label}</Label>
                        <p className="text-sm text-muted-foreground">{curr.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <Button onClick={handleSave} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  <Save className="h-4 w-4 mr-2" />
                  Save Curriculum Settings
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="portal" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Student Portal</CardTitle>
                <CardDescription>
                  Enable or disable the student portal. When enabled, students can log in with access codes to view their results, balances, timetable, and announcements.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-lg border">
                  <div>
                    <Label className="font-semibold">Enable Student Portal</Label>
                    <p className="text-sm text-muted-foreground">
                      Students will be able to log in using access codes generated by the admin.
                    </p>
                  </div>
                  <Switch
                    checked={formData.student_portal_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, student_portal_enabled: checked })}
                  />
                </div>
                {formData.student_portal_enabled && (
                  <div className="p-4 rounded-lg bg-muted/50">
                    <p className="text-sm font-medium mb-2">How it works:</p>
                    <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                      <li>Generate access codes for students from the Students management page</li>
                      <li>Students use their access code at <strong>/student-login</strong> to access the portal</li>
                      <li>Students can view: results, fee balances, attendance, timetable, and announcements</li>
                      <li>Student access is read-only — they cannot modify any data</li>
                    </ul>
                  </div>
                )}
                <Button onClick={handleSave} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  <Save className="h-4 w-4 mr-2" />
                  Save Portal Settings
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bursar" className="mt-6">
            <BursarManagement />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
