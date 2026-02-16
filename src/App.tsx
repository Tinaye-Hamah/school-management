import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

// Public pages
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import SuperuserLogin from "./pages/SuperuserLogin";
import PendingApproval from "./pages/PendingApproval";
import SubscriptionRestricted from "./pages/SubscriptionRestricted";
import NotFound from "./pages/NotFound";

// Superuser pages
import SuperuserDashboard from "./pages/superuser/SuperuserDashboard";
import SuperuserSchools from "./pages/superuser/SuperuserSchools";
import SuperuserSubscriptions from "./pages/superuser/SuperuserSubscriptions";
import SuperuserPendingUsers from "./pages/superuser/SuperuserPendingUsers";

// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminStudents from "./pages/admin/AdminStudents";
import AdminTeachers from "./pages/admin/AdminTeachers";
import AdminClasses from "./pages/admin/AdminClasses";
import AdminSubjects from "./pages/admin/AdminSubjects";
import AdminFinances from "./pages/admin/AdminFinances";
import AdminCommunication from "./pages/admin/AdminCommunication";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminReports from "./pages/admin/AdminReports";
import AdminLibrary from "./pages/admin/AdminLibrary";
import AdminExpenses from "./pages/admin/AdminExpenses";
import AdminSuppliers from "./pages/admin/AdminSuppliers";
import AdminPayroll from "./pages/admin/AdminPayroll";
import AdminIncomeRecords from "./pages/admin/AdminIncomeRecords";
import AdminFinancialReports from "./pages/admin/AdminFinancialReports";

// Teacher pages
import TeacherDashboard from "./pages/teacher/TeacherDashboard";
import TeacherClasses from "./pages/teacher/TeacherClasses";
import TeacherAttendance from "./pages/teacher/TeacherAttendance";
import TeacherSchemes from "./pages/teacher/TeacherSchemes";
import TeacherTimetable from "./pages/teacher/TeacherTimetable";
import TeacherCommunication from "./pages/teacher/TeacherCommunication";
import TeacherMarksEntry from "./pages/teacher/TeacherMarksEntry";
import TeacherLibrary from "./pages/teacher/TeacherLibrary";

// Bursar pages
import BursarDashboard from "./pages/bursar/BursarDashboard";

// Student pages
import StudentLogin from "./pages/StudentLogin";
import StudentDashboard from "./pages/student/StudentDashboard";
import StudentResults from "./pages/student/StudentResults";
import StudentFinances from "./pages/student/StudentFinances";
import StudentAttendance from "./pages/student/StudentAttendance";
import StudentTimetable from "./pages/student/StudentTimetable";
import StudentAnnouncements from "./pages/student/StudentAnnouncements";
import StudentLibrary from "./pages/student/StudentLibrary";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/student-login" element={<StudentLogin />} />
            <Route path="/sudo" element={<SuperuserLogin />} />
            <Route path="/pending-approval" element={<PendingApproval />} />
            <Route path="/subscription-restricted" element={<SubscriptionRestricted />} />
            {/* Superuser Routes */}
            <Route
              path="/superuser"
              element={
                <ProtectedRoute allowedRoles={["superuser"]}>
                  <SuperuserDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/superuser/schools"
              element={
                <ProtectedRoute allowedRoles={["superuser"]}>
                  <SuperuserSchools />
                </ProtectedRoute>
              }
            />
            <Route
              path="/superuser/subscriptions"
              element={
                <ProtectedRoute allowedRoles={["superuser"]}>
                  <SuperuserSubscriptions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/superuser/pending-users"
              element={
                <ProtectedRoute allowedRoles={["superuser"]}>
                  <SuperuserPendingUsers />
                </ProtectedRoute>
              }
            />
            
            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/students"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminStudents />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/teachers"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminTeachers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/classes"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminClasses />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/finances"
              element={
                <ProtectedRoute allowedRoles={["admin", "bursar"]}>
                  <AdminFinances />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/communication"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminCommunication />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/subjects"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminSubjects />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminReports />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/library"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminLibrary />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/expenses"
              element={
                <ProtectedRoute allowedRoles={["admin", "bursar"]}>
                  <AdminExpenses />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/suppliers"
              element={
                <ProtectedRoute allowedRoles={["admin", "bursar"]}>
                  <AdminSuppliers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/payroll"
              element={
                <ProtectedRoute allowedRoles={["admin", "bursar"]}>
                  <AdminPayroll />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/income"
              element={
                <ProtectedRoute allowedRoles={["admin", "bursar"]}>
                  <AdminIncomeRecords />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/financial-reports"
              element={
                <ProtectedRoute allowedRoles={["admin", "bursar"]}>
                  <AdminFinancialReports />
                </ProtectedRoute>
              }
            />
            
            {/* Bursar Routes */}
            <Route
              path="/bursar"
              element={
                <ProtectedRoute allowedRoles={["bursar"]}>
                  <BursarDashboard />
                </ProtectedRoute>
              }
            />

            {/* Teacher Routes */}
            <Route
              path="/teacher"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <TeacherDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/classes"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <TeacherClasses />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/register"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <TeacherAttendance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/schemes"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <TeacherSchemes />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/timetable"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <TeacherTimetable />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/communication"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <TeacherCommunication />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/marks"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <TeacherMarksEntry />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/library"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <TeacherLibrary />
                </ProtectedRoute>
              }
            />
            
            {/* Student Routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/results"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentResults />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/finances"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentFinances />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/attendance"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentAttendance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/timetable"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentTimetable />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/announcements"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentAnnouncements />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/library"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentLibrary />
                </ProtectedRoute>
              }
            />

            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
