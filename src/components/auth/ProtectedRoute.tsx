import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

type AppRole = "superuser" | "admin" | "teacher" | "student" | "bursar";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: AppRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, loading, currentRole, isSuperuser, isAdmin, isTeacher, isStudent, isBursar, isSchoolRestricted, isPendingApproval } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Redirect pending users to pending approval page
  if (isPendingApproval && !isSuperuser) {
    return <Navigate to="/pending-approval" replace />;
  }

  // Check if school subscription is restricted (for non-superusers)
  if (isSchoolRestricted && !isSuperuser) {
    return <Navigate to="/subscription-restricted" replace />;
  }

  // If no specific roles required, just check authentication
  if (!allowedRoles || allowedRoles.length === 0) {
    return <>{children}</>;
  }

  // Check if user has any of the allowed roles
  const hasAllowedRole = allowedRoles.some((role) => {
    switch (role) {
      case "superuser":
        return isSuperuser;
      case "admin":
        return isAdmin;
      case "teacher":
        return isTeacher;
      case "student":
        return isStudent;
      case "bursar":
        return isBursar;
      default:
        return false;
    }
  });

  if (!hasAllowedRole) {
    if (isSuperuser) {
      return <Navigate to="/superuser" replace />;
    } else if (isAdmin) {
      return <Navigate to="/admin" replace />;
    } else if (isBursar) {
      return <Navigate to="/admin/finances" replace />;
    } else if (isTeacher) {
      return <Navigate to="/teacher" replace />;
    } else if (isStudent) {
      return <Navigate to="/student" replace />;
    }
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
}
