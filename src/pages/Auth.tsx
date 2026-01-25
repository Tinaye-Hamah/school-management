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
import { School, ArrowLeft, Mail, Lock, User, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

type AuthMode = "login" | "signup";
type AppRole = "superuser" | "admin" | "teacher";

interface SchoolOption {
  id: string;
  name: string;
}

export default function Auth() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<AppRole | "">("");
  const [schoolId, setSchoolId] = useState("");
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const navigate = useNavigate();
  const { signIn, signUp, user, currentRole, loading, isSuperuser, isAdmin, isTeacher } = useAuth();

  // Fetch schools for signup
  useEffect(() => {
    const fetchSchools = async () => {
      const { data } = await supabase
        .from("schools")
        .select("id, name")
        .order("name");
      
      if (data) {
        setSchools(data);
      }
    };
    
    fetchSchools();
  }, []);

  // Redirect if already logged in - use role booleans for reliability
  useEffect(() => {
    if (!loading && user) {
      // Wait a moment for roles to load, then redirect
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
        if (!role) {
          setIsSubmitting(false);
          return;
        }
        
        const { error } = await signUp(
          email,
          password,
          fullName,
          role as AppRole,
          role !== "superuser" ? schoolId : undefined
        );
        
        if (!error) {
          // Auto-login after signup
          await signIn(email, password);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const needsSchool = role === "admin" || role === "teacher";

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
            Empowering Rural Education
          </h1>
          <p className="text-lg text-primary-foreground/80 max-w-md">
            A comprehensive school management system designed for primary and secondary schools. 
            Manage students, teachers, finances, and more—all from one platform.
          </p>

          <div className="mt-12 space-y-4">
            {[
              "Complete student & teacher management",
              "Financial tracking & reporting",
              "SMS communication with parents",
              "Attendance & scheme book tools",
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
              {mode === "login" ? "Welcome back" : "Create account"}
            </h2>
            <p className="text-muted-foreground">
              {mode === "login"
                ? "Sign in to access your dashboard"
                : "Get started with your school management journey"}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === "signup" && (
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

            <div className="space-y-2">
              <Label htmlFor="role">
                {mode === "login" ? "Sign in as" : "Register as"}
              </Label>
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

            {mode === "signup" && needsSchool && (
              <div className="space-y-2">
                <Label htmlFor="school">Select School</Label>
                <Select value={schoolId} onValueChange={setSchoolId}>
                  <SelectTrigger id="school">
                    <SelectValue placeholder="Select your school" />
                  </SelectTrigger>
                  <SelectContent>
                    {schools.length === 0 ? (
                      <SelectItem value="none" disabled>
                        No schools available yet
                      </SelectItem>
                    ) : (
                      schools.map((school) => (
                        <SelectItem key={school.id} value={school.id}>
                          {school.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {schools.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Contact your superuser to add your school first.
                  </p>
                )}
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full" 
              size="lg"
              disabled={isSubmitting || (mode === "signup" && needsSchool && !schoolId)}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === "login" ? "Signing in..." : "Creating account..."}
                </>
              ) : (
                mode === "login" ? "Sign In" : "Create Account"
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
