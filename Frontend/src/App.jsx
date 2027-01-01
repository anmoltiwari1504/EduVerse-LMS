import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Preloader from "./components/preLoader.jsx";
import Layout from "./components/Layout";
import Home from "./pages/Home";

const AllCourses = lazy(() => import("./pages/AllCourses"));
const BecomeInstructor = lazy(() => import("./pages/BecomeInstructor"));
const InstructorDashboard = lazy(() => import("./pages/instructor/InstructorDashboard"));
const InstructorLayout = lazy(() => import("./pages/instructor/InstructorLayout"));
const QuestionBanks = lazy(() => import("./pages/instructor/QuestionBanks"));
const Exams = lazy(() => import("./pages/instructor/Exams"));
const ExamEditor = lazy(() => import("./pages/instructor/ExamEditor"));
const ExamPreview = lazy(() => import("./pages/instructor/ExamPreview"));
const ExamResults = lazy(() => import("./pages/instructor/ExamResults"));
const AttemptDetail = lazy(() => import("./pages/instructor/AttemptDetail"));
const ExamAnalytics = lazy(() => import("./pages/instructor/ExamAnalytics"));
const InstructorCourses = lazy(() => import("./pages/instructor/InstructorCourses"));
const CourseEditor = lazy(() => import("./pages/instructor/CourseEditor"));
const InstructorLectures = lazy(() => import("./pages/instructor/InstructorLectures"));
const InstructorPreview = lazy(() => import("./pages/instructor/InstructorPreview"));
const InstructorStudents = lazy(() => import("./pages/instructor/InstructorStudents"));
const StudentDetail = lazy(() => import("./pages/instructor/StudentDetail"));
const InstructorAnalytics = lazy(() => import("./pages/instructor/InstructorAnalytics"));
const InstructorAiAssistant = lazy(() => import("./pages/instructor/AiAssistant"));
const InstructorAssignments = lazy(() => import("./pages/instructor/InstructorAssignments"));
const Aboutus = lazy(() => import("./components/Aboutus"));
const Career = lazy(() => import("./components/Career"));
const Pricing = lazy(() => import("./components/Pricing"));
const Partners = lazy(() => import("./components/Partner"));
const Blog = lazy(() => import("./components/Blog"));
const Contact = lazy(() => import("./components/Contact"));
const CoursePage = lazy(() => import("./pages/CoursePage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const LearnPage = lazy(() => import("./pages/LearnPage"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const RequireAdmin = lazy(() => import("./pages/admin/RequireAdmin"));
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AdminInstructors = lazy(() => import("./pages/admin/Instructors"));
const AdminCourses = lazy(() => import("./pages/admin/Courses"));
const AdminEnrollments = lazy(() => import("./pages/admin/Enrollments"));
const AdminSettings = lazy(() => import("./pages/admin/Settings"));
const AdminCoupons = lazy(() => import("./pages/admin/Coupons"));
const AdminCourseReview = lazy(() => import("./pages/admin/CourseReview"));
const AdminReviewQueue = lazy(() => import("./pages/admin/ReviewQueue"));
const AdminRefunds = lazy(() => import("./pages/admin/Refunds"));
const AdminSupport = lazy(() => import("./pages/admin/SupportTickets"));
const AdminAnnouncements = lazy(() => import("./pages/admin/Announcements"));
const AdminRevenue = lazy(() => import("./pages/admin/Revenue"));
const AdminReports = lazy(() => import("./pages/admin/Reports"));
const AdminAuditLogs = lazy(() => import("./pages/admin/AuditLogs"));
const AdminPaymentRequests = lazy(() => import("./pages/admin/PaymentRequests"));
const AdminNotes = lazy(() => import("./pages/admin/Notes"));
const AdminAiManagement = lazy(() => import("./pages/admin/AiManagement"));
const StudentSupport = lazy(() => import("./pages/student/Support"));
const StudentRefunds = lazy(() => import("./pages/student/Refunds"));
const InstructorSupport = lazy(() => import("./pages/instructor/Support"));
const StudentLayout = lazy(() => import("./pages/student/StudentLayout"));
const StudentExams = lazy(() => import("./pages/student/StudentExams"));
const ExamHistory = lazy(() => import("./pages/student/ExamHistory"));
const TakeExam = lazy(() => import("./pages/student/TakeExam"));
const StudentDashboard = lazy(() => import("./pages/student/Dashboard"));
const StudentCourses = lazy(() => import("./pages/student/MyCourses"));
const StudentAssignments = lazy(() => import("./pages/student/Assignments"));
const StudentCertificates = lazy(() => import("./pages/student/Certificates"));
const StudentProfile = lazy(() => import("./pages/student/Profile"));
const StudentAiTutor = lazy(() => import("./pages/student/AiTutor"));
const StudentAiStudyTools = lazy(() => import("./pages/student/AiStudyTools"));
const StudentSmartBook = lazy(() => import("./pages/student/SmartBook"));
const FooterInstructors = lazy(() => import("./pages/info/Instructors"));
const FooterPress = lazy(() => import("./pages/info/Press"));
const FooterHelpCenter = lazy(() => import("./pages/info/HelpCenter"));
const FooterCommunity = lazy(() => import("./pages/info/Community"));
const FooterPrivacy = lazy(() => import("./pages/info/PrivacyPolicy"));

const PageFallback = (
  <div style={{ minHeight: "60vh", display: "grid", placeItems: "center", color: "#8b87a8" }}>
    Loading…
  </div>
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const [loaded, setLoaded] = useState(() => {
    try {
      return sessionStorage.getItem("eduverse_preloaded") === "1";
    } catch {
      return false;
    }
  });

  const handlePreloaderDone = () => {
    try {
      sessionStorage.setItem("eduverse_preloaded", "1");
    } catch {
      /* ignore */
    }
    setLoaded(true);
  };

  return (
    <>
      <style>{`
        *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: var(--font-sans);
          background: var(--bg);
          color: var(--text);
          overflow-x: hidden;
          line-height: 1.6;
        }
        @keyframes spin    { to { transform: rotate(360deg); } }
        @keyframes pulse   { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        @keyframes float   { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-30px) scale(1.05); } }
        @keyframes marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
        @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

        @media (max-width: 768px) {
          .nav-links-desktop, .nav-actions-desktop { display: none !important; }
          .hamburger-btn { display: flex !important; }
        }
      `}</style>

      <>
        {!loaded && <Preloader onDone={handlePreloaderDone} />}

        <ScrollToTop />
        <Suspense fallback={PageFallback}>
          <Routes>
            <Route path="/" element={<Layout />}>
              {/* Home Page */}
              <Route index element={<Home />} />

              {/* Courses Page */}
              <Route path="courses" element={<AllCourses />} />
              <Route path="become-instructor" element={<BecomeInstructor />} />
              <Route path="instructor" element={<InstructorLayout />}>
                <Route index element={<InstructorDashboard />} />
                <Route path="courses" element={<InstructorCourses />} />
                <Route path="courses/new" element={<CourseEditor />} />
                <Route path="courses/:courseId/edit" element={<CourseEditor />} />
                <Route path="courses/:courseId/lectures" element={<InstructorLectures />} />
                <Route path="courses/:courseId/preview" element={<InstructorPreview />} />
                <Route path="students" element={<InstructorStudents />} />
                <Route path="students/:userId" element={<StudentDetail />} />
                <Route path="assignments" element={<InstructorAssignments />} />
                <Route path="analytics" element={<InstructorAnalytics />} />
                <Route path="ai-assistant" element={<InstructorAiAssistant />} />
                <Route path="question-banks" element={<QuestionBanks />} />
                <Route path="exams" element={<Exams />} />
                <Route path="exams/new" element={<ExamEditor />} />
                <Route path="exams/:examId/edit" element={<ExamEditor />} />
                <Route path="exams/:examId/preview" element={<ExamPreview />} />
                <Route path="exams/:examId/results" element={<ExamResults />} />
                <Route path="support" element={<InstructorSupport />} />
                <Route path="attempts/:attemptId" element={<AttemptDetail />} />
                <Route path="exam-analytics" element={<ExamAnalytics />} />
              </Route>
              <Route path="course/:slug" element={<CoursePage />} />
              <Route path="course/:slug/checkout" element={<CheckoutPage />} />
              <Route path="about" element={<Aboutus />} />
              <Route path="Careers" element={<Career />} />
              <Route path="Partners" element={<Partners />} />
              <Route path="Pricing" element={<Pricing />} />
              <Route path="Blog" element={<Blog />} />
              <Route path="Contact" element={<Contact />} />

              {/* Footer pages */}
              <Route path="instructors" element={<FooterInstructors />} />
              <Route path="press" element={<FooterPress />} />
              <Route path="help" element={<FooterHelpCenter />} />
              <Route path="community" element={<FooterCommunity />} />
              <Route path="privacy" element={<FooterPrivacy />} />
            </Route>
            <Route path="course/:slug/learn" element={<LearnPage />} />

            {/* Student Dashboard (UI only) */}
            <Route path="student" element={<StudentLayout />}>
              <Route index element={<StudentDashboard />} />
              <Route path="courses" element={<StudentCourses />} />
              <Route path="ai-tutor" element={<StudentAiTutor />} />
              <Route path="ai-study" element={<StudentAiStudyTools />} />
              <Route path="smartbook" element={<StudentSmartBook />} />
              <Route path="assignments" element={<StudentAssignments />} />
              <Route path="certificates" element={<StudentCertificates />} />
              <Route path="exams" element={<StudentExams />} />
              <Route path="exams/:examId/attempts" element={<ExamHistory />} />
              <Route path="attempts/:attemptId" element={<TakeExam />} />
              <Route path="support" element={<StudentSupport />} />
              <Route path="refunds" element={<StudentRefunds />} />
              <Route path="profile" element={<StudentProfile />} />
            </Route>

            {/* Admin sign-in (email -> OTP -> password) */}
            <Route path="anmol/login" element={<AdminLogin />} />

            {/* Admin Panel: only reachable with a valid admin session */}
            <Route path="anmol" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
              <Route index element={<AdminDashboard />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="instructors" element={<AdminInstructors />} />
              <Route path="courses" element={<AdminCourses />} />
              <Route path="enrollments" element={<AdminEnrollments />} />
              <Route path="payment-requests" element={<AdminPaymentRequests />} />
              <Route path="coupons" element={<AdminCoupons />} />
              <Route path="course-review" element={<AdminCourseReview />} />
              <Route path="review-queue" element={<AdminReviewQueue />} />
              <Route path="refunds" element={<AdminRefunds />} />
              <Route path="support" element={<AdminSupport />} />
              <Route path="announcements" element={<AdminAnnouncements />} />
              <Route path="revenue" element={<AdminRevenue />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="audit-logs" element={<AdminAuditLogs />} />
              <Route path="notes" element={<AdminNotes />} />
              <Route path="ai" element={<AdminAiManagement />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Routes>
        </Suspense>
      </>
    </>
  );
}