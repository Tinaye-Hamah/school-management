import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, Mail, Lock, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function SuperuserLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const navigate = useNavigate();
  const { signIn, user, isSuperuser, loading } = useAuth();

  // Redirect if already logged in as superuser
  useEffect(() => {
    if (!loading && user && isSuperuser) {
      navigate("/superuser", { replace: true });
    }
  }, [user, loading, isSuperuser, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const { error } = await signIn(email, password);
      if (!error) {
        // Will redirect via useEffect if superuser
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-8">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-orange-600 shadow-lg">
            <Shield className="h-8 w-8 text-white" />
          </div>
          <h2 className="font-display text-3xl font-bold text-white">
            Platform Admin
          </h2>
          <p className="text-slate-400 text-sm">
            Superuser access only. Unauthorized access is prohibited.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 bg-slate-800/50 p-8 rounded-xl border border-slate-700">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-slate-300">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
              <Input
                id="email"
                type="email"
                placeholder="admin@platform.com"
                className="pl-10 bg-slate-900 border-slate-600 text-white placeholder:text-slate-500"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-slate-300">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                className="pl-10 bg-slate-900 border-slate-600 text-white placeholder:text-slate-500"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
          </div>

          <Button 
            type="submit" 
            className="w-full bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700" 
            size="lg"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Authenticating...
              </>
            ) : (
              "Access Platform"
            )}
          </Button>
        </form>

        <p className="text-center text-xs text-slate-500">
          This portal is monitored. All access attempts are logged.
        </p>
      </div>
    </div>
  );
}
