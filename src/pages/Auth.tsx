import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Key, Check } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import signupIllustration from "@/assets/auth-signup-illustration.png";
import loginIllustration from "@/assets/auth-login-illustration.png";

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
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  
  const navigate = useNavigate();
  const { signIn, signUp, user, loading, isSuperuser, isAdmin, isTeacher } = useAuth();
  const { toast } = useToast();

  // Validation states
  const isValidEmail = email.includes("@") && email.includes(".");
  const isValidName = fullName.length >= 2;

  useEffect(() => {
    const checkPendingRegistration = async () => {
      if (user && !isSuperuser && !isAdmin && !isTeacher) {
        const { data } = await supabase
          .from("pending_users")
          .select("id, status")
          .eq("user_id", user.id)
          .maybeSingle();

        if (data && data.status === "pending") {
          navigate("/pending-approval", { replace: true });
        }
      }
    };

    if (!loading && user) {
      checkPendingRegistration();
    }
  }, [user, loading, isSuperuser, isAdmin, isTeacher, navigate]);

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
        if (!role || !inviteCode || !agreeTerms) {
          toast({
            title: "Missing information",
            description: "Please fill in all required fields and agree to the terms.",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }

        const codeToCheck = inviteCode.toUpperCase().trim();
        
        const { data: schoolData, error: schoolError } = await supabase
          .from("schools")
          .select("id, name, invite_code")
          .eq("invite_code", codeToCheck)
          .maybeSingle();

        if (schoolError || !schoolData) {
          toast({
            title: "Invalid invite code",
            description: "The school invite code you entered is not valid. Please check with your school head.",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }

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

        const { error: signInError } = await signIn(email, password);
        
        if (signInError) {
          setIsSubmitting(false);
          return;
        }

        const { data: { user: currentUser } } = await supabase.auth.getUser();
        
        if (currentUser) {
          await supabase
            .from("pending_users")
            .insert({
              user_id: currentUser.id,
              email: email,
              full_name: fullName,
              requested_role: role,
              school_id: schoolData.id,
            });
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
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: "#C4A77D" }}>
      <div className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col lg:flex-row">
        {/* Left Panel - Form */}
        <div className="flex-1 p-8 lg:p-12">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">
            {mode === "login" ? "Login" : "Sign Up"}
          </h1>

          <form onSubmit={handleSubmit} className="space-y-6">
            {mode === "signup" && (
              <>
                {/* Full Name */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    Full Name
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Tinaye Hamandishe"
                      className="w-full pb-2 border-b-2 border-gray-300 focus:border-teal-600 outline-none text-gray-600 placeholder:text-gray-400 bg-transparent"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                    {isValidName && (
                      <Check className="absolute right-0 top-1/2 -translate-y-1/2 h-5 w-5 text-teal-600" />
                    )}
                  </div>
                </div>

                {/* School Invite Code */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    School Invite Code
                  </label>
                  <div className="relative">
                    <Key className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-5 text-amber-500" />
                    <input
                      type="text"
                      placeholder="E.G., ABC12345"
                      className="w-full pl-8 pb-2 border-b-2 border-gray-300 focus:border-teal-600 outline-none text-gray-600 placeholder:text-gray-400 bg-transparent uppercase"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      required
                    />
                  </div>
                  <p className="text-xs text-gray-500 italic">
                    Ask Your School Administrator for invite code
                  </p>
                </div>
              </>
            )}

            {/* Email */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                {mode === "signup" ? "Email Address" : "Email"}
              </label>
              <div className="relative">
                <input
                  type="email"
                  placeholder="johndoe@ronga.com"
                  className="w-full pb-2 border-b-2 border-gray-300 focus:border-teal-600 outline-none text-gray-600 placeholder:text-gray-400 bg-transparent"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {isValidEmail && (
                  <Check className="absolute right-0 top-1/2 -translate-y-1/2 h-5 w-5 text-teal-600" />
                )}
              </div>
            </div>

            {/* Password */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="w-full pb-2 border-b-2 border-gray-300 focus:border-teal-600 outline-none text-gray-600 placeholder:text-gray-400 bg-transparent pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-0 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {mode === "signup" && (
              <>
                {/* Register As */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    Register As
                  </label>
                  <select
                    className="w-full pb-2 border-b-2 border-gray-300 focus:border-teal-600 outline-none text-gray-600 bg-transparent cursor-pointer"
                    value={role}
                    onChange={(e) => setRole(e.target.value as AppRole)}
                    required
                  >
                    <option value="">Select your role</option>
                    <option value="admin">School Administrator</option>
                    <option value="teacher">Teacher</option>
                  </select>
                </div>

                {/* Terms Checkbox */}
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="terms"
                    checked={agreeTerms}
                    onCheckedChange={(checked) => setAgreeTerms(checked as boolean)}
                    className="data-[state=checked]:bg-teal-600 data-[state=checked]:border-teal-600"
                  />
                  <label htmlFor="terms" className="text-sm text-gray-700 cursor-pointer">
                    I agree to the Terms & Conditions
                  </label>
                </div>
              </>
            )}

            {mode === "login" && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="remember"
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(checked as boolean)}
                    className="data-[state=checked]:bg-teal-600 data-[state=checked]:border-teal-600"
                  />
                  <label htmlFor="remember" className="text-sm text-gray-700 cursor-pointer">
                    Remember me
                  </label>
                </div>
                <button type="button" className="text-sm text-gray-700 underline hover:text-teal-600">
                  Forgot Password
                </button>
              </div>
            )}

            {/* Buttons */}
            <div className="flex gap-4 pt-4">
              {mode === "login" ? (
                <>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-3 px-6 rounded-full font-semibold text-white transition-all disabled:opacity-50"
                    style={{ backgroundColor: "#1A7A7A" }}
                  >
                    {isSubmitting ? "Signing in..." : "Login"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className="flex-1 py-3 px-6 rounded-full font-semibold border-2 transition-all hover:bg-gray-50"
                    style={{ borderColor: "#1A7A7A", color: "#1A7A7A" }}
                  >
                    Sign Up
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="submit"
                    disabled={isSubmitting || !agreeTerms}
                    className="flex-1 py-3 px-6 rounded-full font-semibold text-white transition-all disabled:opacity-50"
                    style={{ backgroundColor: "#1A7A7A" }}
                  >
                    {isSubmitting ? "Submitting..." : "Sign Up"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("login")}
                    className="flex-1 py-3 px-6 rounded-full font-semibold border-2 transition-all hover:bg-gray-50"
                    style={{ borderColor: "#1A7A7A", color: "#1A7A7A" }}
                  >
                    Login
                  </button>
                </>
              )}
            </div>
          </form>
        </div>

        {/* Right Panel - Illustration */}
        <div className="hidden lg:flex flex-1 items-center justify-center bg-gradient-to-br from-sky-50 to-teal-50 p-4">
          <img
            src={mode === "signup" ? signupIllustration : loginIllustration}
            alt="School Management Platform"
            className="w-full h-full object-cover rounded-2xl shadow-lg"
            style={{ maxHeight: "100%", minHeight: "400px" }}
          />
        </div>
      </div>
    </div>
  );
}
