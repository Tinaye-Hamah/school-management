import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Loader2, ArrowLeft, GraduationCap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export default function StudentLogin() {
  const [accessCode, setAccessCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim()) return;

    setIsSubmitting(true);

    try {
      // Look up the access code
      const { data: access, error } = await supabase
        .from("student_access")
        .select("id, student_id, school_id, is_active, user_id")
        .eq("access_code", accessCode.toUpperCase().trim())
        .maybeSingle();

      if (error || !access) {
        toast({ title: "Invalid access code", description: "Please check your code and try again.", variant: "destructive" });
        setIsSubmitting(false);
        return;
      }

      if (!access.is_active) {
        toast({ title: "Access disabled", description: "Your student portal access has been disabled. Contact your school admin.", variant: "destructive" });
        setIsSubmitting(false);
        return;
      }

      // Check if school has student portal enabled
      const { data: school } = await supabase
        .from("schools")
        .select("student_portal_enabled")
        .eq("id", access.school_id)
        .maybeSingle();

      if (!school?.student_portal_enabled) {
        toast({ title: "Portal not available", description: "Your school has not enabled the student portal yet.", variant: "destructive" });
        setIsSubmitting(false);
        return;
      }

      // If no user_id linked yet, create an auth account for this student
      if (!access.user_id) {
        const email = `student-${access.id}@ronga.local`;
        const password = accessCode.toUpperCase().trim();

        // Try signing in first (account may already exist from a previous attempt)
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        
        if (signInError) {
          // Account doesn't exist yet, create it
          const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
            email,
            password,
            options: { data: { is_student: true } },
          });

          if (signUpError) {
            toast({ title: "Error", description: signUpError.message, variant: "destructive" });
            setIsSubmitting(false);
            return;
          }

          if (signUpData.user) {
            // Link user to student_access
            await supabase.from("student_access").update({ user_id: signUpData.user.id }).eq("id", access.id);
            
            // Create user role
            await supabase.from("user_roles").insert({
              user_id: signUpData.user.id,
              role: "student" as any,
              school_id: access.school_id,
            });
          }
        }
      } else {
        // User already linked, sign in
        const email = `student-${access.id}@ronga.local`;
        const password = accessCode.toUpperCase().trim();
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          toast({ title: "Error", description: "Could not sign in. Contact your school admin.", variant: "destructive" });
          setIsSubmitting(false);
          return;
        }
      }

      toast({ title: "Welcome!", description: "You've successfully logged in to the student portal." });
      navigate("/student", { replace: true });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: "#e5e7eb" }}>
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden p-8 lg:p-12">
        <Link to="/auth" className="flex items-center gap-2 text-sm text-gray-600 hover:text-teal-600 mb-6 transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back to main login
        </Link>

        <div className="flex items-center gap-3 mb-8">
          <div className="h-12 w-12 rounded-xl flex items-center justify-center" style={{ background: "#1A7A7A" }}>
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Student Portal</h1>
            <p className="text-sm text-gray-500">Enter your access code to continue</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
              Access Code
            </label>
            <input
              type="text"
              placeholder="Enter your access code"
              className="w-full pb-2 border-b-2 border-gray-300 focus:border-teal-600 outline-none text-gray-600 placeholder:text-gray-400 bg-transparent uppercase text-center text-xl tracking-widest"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
              required
            />
            <p className="text-xs text-gray-500 italic text-center">
              Your access code was provided by your school administrator
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !accessCode.trim()}
            className="w-full py-3 px-6 rounded-full font-semibold text-white transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            style={{ backgroundColor: "#1A7A7A" }}
          >
            {isSubmitting ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Verifying...</>
            ) : (
              "Access Portal"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
