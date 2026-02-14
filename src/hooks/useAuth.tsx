import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

type AppRole = "superuser" | "admin" | "teacher" | "student" | "bursar";
type SubscriptionStatus = "active" | "expired" | "suspended" | "trial";

interface UserRole {
  role: AppRole;
  school_id: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: UserRole[];
  currentRole: AppRole | null;
  schoolId: string | null;
  schoolSubscriptionStatus: SubscriptionStatus | null;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, role: AppRole, schoolId?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshRoles: () => Promise<void>;
  isSuperuser: boolean;
  isAdmin: boolean;
  isTeacher: boolean;
  isStudent: boolean;
  isBursar: boolean;
  isSchoolRestricted: boolean;
  isPendingApproval: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [schoolSubscriptionStatus, setSchoolSubscriptionStatus] = useState<SubscriptionStatus | null>(null);
  const [isPendingApproval, setIsPendingApproval] = useState(false);
  const { toast } = useToast();

  const fetchUserRoles = async (userId: string) => {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role, school_id")
      .eq("user_id", userId);

    if (error) {
      console.error("Error fetching roles:", error);
      return [];
    }

    // If no roles, check if user has a pending registration
    if (!data || data.length === 0) {
      const { data: pendingData } = await supabase
        .from("pending_users")
        .select("status")
        .eq("user_id", userId)
        .eq("status", "pending")
        .maybeSingle();
      
      setIsPendingApproval(!!pendingData);
    } else {
      setIsPendingApproval(false);
    }

    return data as UserRole[];
  };

  const refreshRoles = async () => {
    if (user) {
      const newRoles = await fetchUserRoles(user.id);
      setRoles(newRoles);
    }
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          // Defer role fetching to avoid deadlock
          setTimeout(() => {
            fetchUserRoles(session.user.id).then(setRoles);
          }, 0);
        } else {
          setRoles([]);
        }
        
        setLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchUserRoles(session.user.id).then(setRoles);
      }
      
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        toast({
          title: "Sign in failed",
          description: error.message,
          variant: "destructive",
        });
        return { error };
      }

      toast({
        title: "Welcome back!",
        description: "You have successfully signed in.",
      });

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    role: AppRole,
    schoolId?: string
  ) => {
    try {
      const redirectUrl = `${window.location.origin}/`;
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) {
        toast({
          title: "Sign up failed",
          description: error.message,
          variant: "destructive",
        });
        return { error };
      }

      if (data.user) {
        // Create profile
        const { error: profileError } = await supabase
          .from("profiles")
          .insert({
            user_id: data.user.id,
            email: email,
            full_name: fullName,
          });

        if (profileError) {
          console.error("Profile creation error:", profileError);
        }

        // Create user role
        const { error: roleError } = await supabase
          .from("user_roles")
          .insert({
            user_id: data.user.id,
            role: role,
            school_id: schoolId || null,
          });

        if (roleError) {
          console.error("Role creation error:", roleError);
        }
      }

      toast({
        title: "Account created!",
        description: "You can now sign in with your credentials.",
      });

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setRoles([]);
    toast({
      title: "Signed out",
      description: "You have been signed out successfully.",
    });
  };

  const currentRole = roles.length > 0 ? roles[0].role : null;
  const schoolId = roles.find(r => r.school_id)?.school_id || null;
  const isSuperuser = roles.some(r => r.role === "superuser");
  const isAdmin = roles.some(r => r.role === "admin");
  const isTeacher = roles.some(r => r.role === "teacher");
  const isStudent = roles.some(r => r.role === "student");
  const isBursar = roles.some(r => r.role === "bursar");
  const isSchoolRestricted = !isSuperuser && schoolSubscriptionStatus !== null && 
    (schoolSubscriptionStatus === "expired" || schoolSubscriptionStatus === "suspended");

  // Fetch school subscription status when schoolId changes
  useEffect(() => {
    const fetchSchoolStatus = async () => {
      if (!schoolId || isSuperuser) {
        setSchoolSubscriptionStatus(null);
        return;
      }

      const { data, error } = await supabase
        .from("schools")
        .select("subscription_status")
        .eq("id", schoolId)
        .single();

      if (!error && data) {
        setSchoolSubscriptionStatus(data.subscription_status as SubscriptionStatus);
      }
    };

    fetchSchoolStatus();
  }, [schoolId, isSuperuser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        roles,
        currentRole,
        schoolId,
        schoolSubscriptionStatus,
        signIn,
        signUp,
        signOut,
        refreshRoles,
        isSuperuser,
        isStudent,
        isAdmin,
        isTeacher,
        isSchoolRestricted,
        isPendingApproval,
        isBursar,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
