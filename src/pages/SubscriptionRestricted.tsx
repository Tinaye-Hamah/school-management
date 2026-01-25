import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AlertTriangle, LogOut, Mail } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function SubscriptionRestricted() {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className="h-20 w-20 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="h-10 w-10 text-destructive" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">
            Access Restricted
          </h1>
          <p className="text-muted-foreground">
            Your school's subscription has expired or been suspended. Please contact your school administrator or the platform support team to restore access.
          </p>
        </div>

        <div className="bg-muted/50 rounded-lg p-4 text-left space-y-2">
          <h3 className="font-medium text-sm">What you can do:</h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Contact your school head or administrator</li>
            <li>• Reach out to EduManage Pro support</li>
            <li>• Wait for subscription renewal</li>
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <Button variant="outline" className="w-full" asChild>
            <a href="mailto:support@example.com">
              <Mail className="h-4 w-4 mr-2" />
              Contact Support
            </a>
          </Button>
          <Button variant="ghost" className="w-full" onClick={handleSignOut}>
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}
