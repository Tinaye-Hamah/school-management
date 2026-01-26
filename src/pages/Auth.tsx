import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { School, ArrowLeft, Mail, Lock, User, Loader2, Key } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type AuthMode = "login" | "signup";
type AppRole = "admin" | "teacher";

export default function Auth() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<AppRole | "">("");
  const [inviteCode, setInviteCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const navigate = useNavigate();
  const { signIn, signUp, user, loading, isSuperuser, isAdmin, isTeacher } = useAuth();
  const { toast } = useToast();

  // Check for pending registration status
  const [hasPendingRegistration, setHasPendingRegistration] = useState(false);

  useEffect(() => {
    const checkPendingRegistration = async () => {
      if (user && !isSuperuser && !isAdmin && !isTeacher) {
        const { data } = await supabase
          .from("pending_users")
          .select("id, status")
          .eq("user_id", user.id)
          .maybeSingle();

        // Only redirect to pending page if status is actually "pending"
        if (data && data.status === "pending") {
          setHasPendingRegistration(true);
          navigate("/pending-approval", { replace: true });
        }
      }
    };

    if (!loading && user) {
      checkPendingRegistration();
    }
  }, [user, loading, isSuperuser, isAdmin, isTeacher, navigate]);

  // Redirect if already logged in with role
  useEffect(() => {
    if (!loading && user) {
      const redirectTimer = setTimeout(() => {
        if (isSuperuser) {
          navigate("/superuser", { replace: true });
        } else if (isAdmin) {
          navigate("/admin", { replace: true });
        } else if (isTeacher) {
          navigate("/teacher", { replace: true });
        }
      }, 100);
      
      return () => clearTimeout(redirectTimer);
    }
  }, [user, loading, isSuperuser, isAdmin, isTeacher, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (mode === "login") {
        const { error } = await signIn(email, password);
        if (!error) {
          // Will redirect via useEffect
        }
      } else {
        if (!role || !inviteCode) {
          toast({
            title: "Missing information",
            description: "Please fill in all required fields.",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }

        // Verify invite code and get school
        const codeToCheck = inviteCode.toUpperCase().trim();
        console.log("Checking invite code:", codeToCheck);
        
        const { data: schoolData, error: schoolError } = await supabase
          .from("schools")
          .select("id, name, invite_code")
          .eq("invite_code", codeToCheck)
          .maybeSingle();

        console.log("School lookup result:", { schoolData, schoolError });

        if (schoolError || !schoolData) {
          toast({
            title: "Invalid invite code",
            description: "The school invite code you entered is not valid. Please check with your school head.",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }

        // Sign up the user
        const { error: signUpError } = await signUp(
          email,
          password,
          fullName,
          role as AppRole,
          schoolData.id
        );
        
        if (signUpError) {
          setIsSubmitting(false);
          return;
        }

        // Auto-login after signup
        const { error: signInError } = await signIn(email, password);
        
        if (signInError) {
          setIsSubmitting(false);
          return;
        }

        // Create pending registration (user is now logged in)
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        
        if (currentUser) {
          const { error: pendingError } = await supabase
            .from("pending_users")
            .insert({
              user_id: currentUser.id,
              email: email,
              full_name: fullName,
              requested_role: role,
              school_id: schoolData.id,
            });

          if (pendingError) {
            console.error("Pending registration error:", pendingError);
          }
        }

        toast({
          title: "Registration submitted!",
          description: `Your request to join ${schoolData.name} is pending approval.`,
        });

        navigate("/pending-approval", { replace: true });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 gradient-hero relative">
        <div className="absolute inset-0 opacity-30 bg-pattern" />
        
        <div className="relative flex flex-col justify-center px-12 lg:px-16">
          <div className="flex items-center gap-3 mb-12">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl gradient-primary shadow-lg">
              <School className="h-7 w-7 text-primary-foreground" />
            </div>
            <span className="font-display text-3xl font-bold text-primary-foreground">
              EduManage Pro
            </span>
          </div>
          
          <h1 className="font-display text-4xl font-bold text-primary-foreground mb-6">
            Empowering Zimbabwean Rural Education
          </h1>
          <p className="text-lg text-primary-foreground/80 max-w-md">
            A comprehensive school management system designed for Zimbabwean primary and secondary schools. 
            Manage learners, teachers, finances, and more—all from one platform.
          </p>

          <div className="mt-12 space-y-4">
            {[
              "Complete learner & teacher management",
              "Fee tracking in USD/ZiG with EcoCash support",
              "SMS notifications via Econet/NetOne",
              "ZIMSEC-aligned scheme book tools",
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-3">
                <div className="h-2 w-2 rounded-full bg-accent" />
                <span className="text-primary-foreground/80">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel - Auth Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md space-y-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <div className="space-y-2">
            <h2 className="font-display text-3xl font-bold">
              {mode === "login" ? "Welcome back" : "Join your school"}
            </h2>
            <p className="text-muted-foreground">
              {mode === "login"
                ? "Sign in to access your dashboard"
                : "Enter your school's invite code to register"}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === "signup" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input
                      id="name"
                      type="text"
                      placeholder="John Doe"
                      className="pl-10"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="inviteCode">School Invite Code</Label>
                  <div className="relative">
                    <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input
                      id="inviteCode"
                      type="text"
                      placeholder="e.g., ABC12345"
                      className="pl-10 uppercase"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      required
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Ask your school administrator for the invite code
                  </p>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@school.com"
                  className="pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  className="pl-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            </div>

            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="role">Register as</Label>
                <Select value={role} onValueChange={(v) => setRole(v as AppRole)} required>
                  <SelectTrigger id="role">
                    <SelectValue placeholder="Select your role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">School Administrator</SelectItem>
                    <SelectItem value="teacher">Teacher</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full" 
              size="lg"
              disabled={isSubmitting || (mode === "signup" && (!inviteCode || !role))}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  {mode === "login" ? "Signing in..." : "Submitting..."}
                </>
              ) : (
                mode === "login" ? "Sign In" : "Submit Registration"
              )}
            </Button>
          </form>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setMode(mode === "login" ? "signup" : "login")}
              className="text-sm text-primary hover:underline"
            >
              {mode === "login"
                ? "Don't have an account? Sign up"
                : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
