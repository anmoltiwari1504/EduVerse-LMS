import { useState } from "react";
import { Routes, Route } from "react-router-dom";
import Preloader from "./components/preLoader.jsx";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import AllCourses from "./pages/AllCourses";
import BecomeInstructor from "./pages/BecomeInstructor";
import InstructorDashboard from "./pages/instructor/InstructorDashboard";
import Aboutus from "./components/Aboutus";
import Career from "./components/Career";
import Pricing from "./components/Pricing";
import Partners from "./components/Partner";
import Blog from "./components/Blog";
import Contact from "./components/Contact";
import CoursePage from "./pages/CoursePage";
import LearnPage from "./pages/LearnPage";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminLogin from "./pages/admin/AdminLogin";
import RequireAdmin from "./pages/admin/RequireAdmin";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminUsers from "./pages/admin/Users";
import AdminInstructors from "./pages/admin/Instructors";
import AdminCourses from "./pages/admin/Courses";
import AdminEnrollments from "./pages/admin/Enrollments";
import AdminSettings from "./pages/admin/Settings";
import StudentLayout from "./pages/student/StudentLayout";
import StudentDashboard from "./pages/student/Dashboard";
import StudentCourses from "./pages/student/MyCourses";
import StudentAssignments from "./pages/student/Assignments";
import StudentCertificates from "./pages/student/Certificates";
import StudentProfile from "./pages/student/Profile";
import FooterInstructors from "./pages/info/Instructors";
import FooterPress from "./pages/info/Press";
import FooterHelpCenter from "./pages/info/HelpCenter";
import FooterCommunity from "./pages/info/Community";
import FooterPrivacy from "./pages/info/PrivacyPolicy";

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [navVisible, setNavVisible] = useState(false);

  const handlePreloaderDone = () => {
    setLoaded(true);
    setTimeout(() => setNavVisible(true), 200);
  };

  return (
    <>
      <style>{`
        *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
        html { scroll-behavior: smooth; }
        body {
          font-family: 'DM Sans', sans-serif;
          background: #0a0a12;
          color: #f1f0ff;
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

        {loaded && (
          <Routes>
            <Route path="/" element={<Layout />}>
              {/* Home Page */}
              <Route index element={<Home />} />

              {/* Courses Page */}
              <Route path="courses" element={<AllCourses />} />
              <Route path="become-instructor" element={<BecomeInstructor />} />
              <Route path="instructor" element={<InstructorDashboard />} />
              <Route path="course/:slug" element={<CoursePage />} />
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
              <Route path="assignments" element={<StudentAssignments />} />
              <Route path="certificates" element={<StudentCertificates />} />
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
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Routes>
        )}
      </>
    </>
  );
}