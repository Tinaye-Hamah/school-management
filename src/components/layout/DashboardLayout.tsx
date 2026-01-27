import { ReactNode, useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { Bell, Search, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface DashboardLayoutProps {
  children: ReactNode;
  role: "superuser" | "admin" | "teacher";
  schoolName?: string;
  userName?: string;
}

interface SchoolInfo {
  name: string;
  logo_url: string | null;
  motto: string | null;
}

interface ProfileInfo {
  full_name: string;
  avatar_url: string | null;
}

export function DashboardLayout({
  children,
  role,
  schoolName,
  userName = "User",
}: DashboardLayoutProps) {
  const { user, schoolId } = useAuth();
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [profile, setProfile] = useState<ProfileInfo | null>(null);

  useEffect(() => {
    const fetchSchoolAndProfile = async () => {
      if (schoolId) {
        const { data: schoolData } = await supabase
          .from("schools")
          .select("name, logo_url, motto")
          .eq("id", schoolId)
          .single();
        
        if (schoolData) setSchool(schoolData);
      }

      if (user) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("user_id", user.id)
          .single();
        
        if (profileData) setProfile(profileData);
      }
    };

    fetchSchoolAndProfile();
  }, [schoolId, user]);

  const displayName = profile?.full_name || userName;
  const displaySchoolName = school?.name || schoolName;
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar role={role} schoolName={displaySchoolName} />
      
      {/* Main Content */}
      <div className="pl-64">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-6 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="flex items-center gap-4 flex-1 max-w-md">
            {/* School Logo */}
            {school?.logo_url && (
              <div className="hidden md:flex h-10 w-10 items-center justify-center rounded-lg overflow-hidden bg-muted">
                <img
                  src={school.logo_url}
                  alt="School Logo"
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search..."
                className="pl-10 bg-muted/50 border-0 focus-visible:ring-1"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* School Motto */}
            {school?.motto && (
              <div className="hidden lg:block text-sm italic text-muted-foreground max-w-[200px] truncate">
                "{school.motto}"
              </div>
            )}
            
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5" />
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground">
                3
              </span>
            </Button>
            
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-medium">{displayName}</p>
                <p className="text-xs text-muted-foreground capitalize">{role}</p>
              </div>
              <Avatar className="h-10 w-10">
                <AvatarImage src={profile?.avatar_url || undefined} alt={displayName} />
                <AvatarFallback className="bg-primary text-primary-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
