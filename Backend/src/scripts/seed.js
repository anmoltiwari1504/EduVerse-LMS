/*
  Usage (run inside the Backend folder):
    node src/scripts/seed.js admin     -> creates / promotes the admin account from ADMIN_EMAIL + ADMIN_PASSWORD
    node src/scripts/seed.js demo      -> admin + sample instructors, students, courses, lectures, assignments, enrollments
  Or: npm run seed:admin   |   npm run seed:demo

  Set ADMIN_EMAIL / ADMIN_PASSWORD (and optionally ADMIN_FIRSTNAME / ADMIN_LASTNAME) in .env first.
  "demo" is for local testing only - do not run it on a production database.
*/
const dotenv = require("dotenv");
dotenv.config();

const dns = require("dns");
const mongoose = require("mongoose");
const Visiter = require("../models/Visiter.model");
const Course = require("../models/course.model");
const Lecture = require("../models/lecture.model");
const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const EnrolledUser = require("../models/enrolledUser.model");
const StudyLog = require("../models/studyLog.model");
const Activity = require("../models/activity.model");
const { uniqueSlug, issueCertificate } = require("../services/course.service");
const { dayKey, addDays } = require("../utils/helpers");

const DEMO_PASSWORD = "Demo@123";
const daysAgo = (n) => new Date(Date.now() - n * 86400000);

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in your .env file first");
  }

    let admin = await Visiter.findOne({ usermail: email }).select("+password");
  if (admin) {
    admin.role = "admin";
    admin.status = "active";
    admin.password = password; // reset from .env (the model hashes it on save)
    await admin.save();
    console.log(`Existing account ${email} is now an admin (password updated from .env)`)
  }
    
    else {
    admin = await Visiter.create({
      firstname: process.env.ADMIN_FIRSTNAME || "Admin",
      lastname: process.env.ADMIN_LASTNAME || "User",
      usermail: email,
      password,
      role: "admin",
      status: "active",
    });
    console.log(`Admin created: ${email}`);
  }
  return admin;
}

const COURSES = [
  { title: "MERN Stack Development", category: "Web", level: "Intermediate", price: 8999, duration: "16 Weeks", instructor: "Bhavesh Joshi",
    thumbnail: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=1600&auto=format&fit=crop",
    description: "Master MongoDB, Express, React, and Node.js with production-grade projects and industry workflows.",
    lectures: ["React Basics", "Component Architecture", "Routing & State", "Node.js Fundamentals", "Express Routing", "Authentication", "MongoDB Models", "Production Deployment"] },
  { title: "Machine Learning Mastery", category: "AI / ML", level: "Intermediate", price: 9999, duration: "18 Weeks", instructor: "Dr. Aryan Mehta",
    thumbnail: "https://images.unsplash.com/photo-1527474305487-b87b222841cc?q=80&w=1600&auto=format&fit=crop",
    description: "Python, data foundations, classic ML algorithms and an introduction to deep learning.",
    lectures: ["Python for Data", "NumPy & Pandas", "Linear Regression", "Classification", "Model Evaluation", "Neural Networks"] },
  { title: "UI/UX Design Professional", category: "Design", level: "Beginner", price: 5999, duration: "12 Weeks", instructor: "Ritika Sharma",
    thumbnail: "https://images.unsplash.com/photo-1559028012-481c04fa702d?q=80&w=1600&auto=format&fit=crop",
    description: "Design foundations, the UX process and modern UI systems in Figma.",
    lectures: ["Design Foundations", "User Research", "Wireframing", "Visual Design", "Design Systems"] },
  { title: "React Development Bootcamp", category: "Web", level: "Intermediate", price: 6999, duration: "14 Weeks", instructor: "Bhavesh Joshi",
    thumbnail: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?q=80&w=1600&auto=format&fit=crop",
    description: "React foundations, hooks and production-ready React apps.",
    lectures: ["React Foundations", "State & Props", "Modern Hooks", "Performance", "Production Apps"] },
  { title: "DSA Mastery", category: "DSA", level: "Intermediate", price: 7999, duration: "20 Weeks", instructor: "Rohan Kapoor",
    thumbnail: "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?q=80&w=1600&auto=format&fit=crop",
    description: "Core programming logic, advanced data structures and interview patterns.",
    lectures: ["Complexity", "Arrays & Strings", "Linked Lists", "Trees", "Graphs", "Dynamic Programming"] },
  { title: "AWS Cloud Engineering", category: "Cloud", level: "Intermediate", price: 8499, duration: "15 Weeks", instructor: "Rahul Verma",
    thumbnail: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1600&auto=format&fit=crop",
    description: "Cloud foundations, core AWS services, deployment and scaling.",
    lectures: ["Cloud Basics", "IAM", "EC2 & S3", "Networking", "Scaling & Monitoring"] },
];

async function seedDemo() {
  const admin = await seedAdmin();

  // ---- instructors ----
  const instructorData = [
    { firstname: "Bhavesh", lastname: "Joshi", usermail: "bhavesh@demo.com", expertise: "Web Development", status: "active" },
    { firstname: "Ritika", lastname: "Sharma", usermail: "ritika@demo.com", expertise: "UI / UX Design", status: "active" },
    { firstname: "Kunal", lastname: "Mehta", usermail: "kunal@demo.com", expertise: "Machine Learning", status: "pending" },
  ];
  const instructors = [];
  for (const d of instructorData) {
    let u = await Visiter.findOne({ usermail: d.usermail });
    if (!u) u = await Visiter.create({ ...d, password: DEMO_PASSWORD, role: "instructor", approvedAt: d.status === "active" ? new Date() : undefined });
    instructors.push(u);
  }

  // ---- students ----
  const studentData = [
    ["Aman", "Verma", "IIT Delhi", "Delhi"], ["Sneha", "Rao", "VIT Vellore", "Vellore"],
    ["Riya", "Sharma", "DU", "Delhi"], ["Arjun", "Nair", "IIIT Hyderabad", "Hyderabad"],
    ["Priya", "Singh", "LPU", "Jalandhar"], ["Rahul", "Gupta", "NIT Jaipur", "Jaipur"],
  ];
  const students = [];
  for (const [i, [firstname, lastname, collegename, city]] of studentData.entries()) {
    const usermail = `${firstname.toLowerCase()}@demo.com`;
    let u = await Visiter.findOne({ usermail });
    if (!u) {
      u = await Visiter.create({
        firstname, lastname, usermail, password: DEMO_PASSWORD, role: "student",
        status: i === 2 ? "blocked" : "active", collegename, city, edulevel: "UG",
        userphone: "+91 98765 4321" + i, graduationcourse: "B.Tech CSE",
        createdAt: daysAgo(40 - i * 6),
      });
    }
    students.push(u);
  }

  // ---- courses + lectures + assignments ----
  const courses = [];
  for (const [i, c] of COURSES.entries()) {
    let course = await Course.findOne({ title: c.title });
    if (!course) {
      const { lectures, ...data } = c;
      const inst = instructors.find((x) => `${x.firstname} ${x.lastname}` === c.instructor);
      course = await Course.create({
        ...data, instructorId: inst?._id, slug: await uniqueSlug(c.title), isPublished: i !== 5,
      });
      await Lecture.insertMany(lectures.map((title, n) => ({
        courseId: course._id, title, lectureOrder: n + 1,
        videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4", notes: `Notes for ${title}`,
      })));
      await Assignment.insertMany([
        { courseId: course._id, title: `${c.title}: Mini project`, description: "Build and submit a small project.", dueDate: daysAgo(-6 - i), createdBy: admin._id },
        { courseId: course._id, title: `${c.title}: Weekly quiz`, description: "Answer the weekly quiz.", dueDate: daysAgo(3), createdBy: admin._id },
      ]);
    }
    courses.push(course);
  }

  // ---- enrollments with realistic progress ----
  // [student index, course index, lectures completed, days ago enrolled]
  const plan = [
    [0, 0, 6, 25], [0, 1, 2, 18], [0, 4, 6, 60], [0, 2, 5, 50], [0, 5, 1, 3],
    [1, 0, 3, 12], [1, 4, 2, 9], [2, 3, 1, 33], [3, 0, 8, 28], [3, 1, 3, 15],
    [4, 2, 0, 5], [5, 3, 4, 1], [5, 0, 1, 2],
  ];
  const today = dayKey();
  for (const [si, ci, done, ago] of plan) {
    const course = courses[ci];
    const student = students[si];
    if (await EnrolledUser.exists({ userId: student._id, courseId: course._id })) continue;

    const lectures = await Lecture.find({ courseId: course._id }).sort({ lectureOrder: 1 });
    const completedLectures = lectures.slice(0, done).map((l, n) => ({ lectureId: l._id, completedAt: daysAgo(Math.max(ago - n - 1, 0)) }));
    const finished = lectures.length > 0 && done >= lectures.length;
    const enrollment = await EnrolledUser.create({
      userId: student._id, courseId: course._id, amount: course.price, completedLectures,
      status: finished ? "completed" : "active", completedAt: finished ? daysAgo(2) : undefined,
      lastAccessedAt: daysAgo(si), createdAt: daysAgo(ago),
    });
    if (finished) await issueCertificate(student, course);

    // a few submissions
    if (done > 2) {
      const a = await Assignment.findOne({ courseId: course._id, title: /Weekly quiz/ });
      if (a) await Submission.create({ assignmentId: a._id, studentId: student._id, content: "My answers", submittedAt: daysAgo(4) });
    }
    void enrollment;
  }

  // ---- study time for the first student: last 7 days ----
  const first = students[0];
  if (!(await StudyLog.exists({ userId: first._id }))) {
    const hours = [90, 60, 120, 30, 75, 150, 45];
    for (let i = 0; i < 7; i += 1) {
      await StudyLog.create({ userId: first._id, courseId: courses[0]._id, day: addDays(today, -i), minutes: hours[i] });
    }
  }

  await Activity.insertMany([
    { type: "instructor_applied", text: "Kunal Mehta applied as an instructor", tone: "amber", createdAt: daysAgo(0) },
    { type: "enrollment", text: "Priya Singh enrolled in “UI/UX Design Professional”", tone: "green", createdAt: daysAgo(1) },
    { type: "user_blocked", text: "Riya Sharma was blocked", tone: "red", createdAt: daysAgo(2) },
  ]).catch(() => {});

  console.log("\nDemo data ready.");
  console.log(`  Admin     : ${admin.usermail}  (your ADMIN_PASSWORD)`);
  console.log(`  Student   : aman@demo.com / ${DEMO_PASSWORD}`);
  console.log(`  Instructor: bhavesh@demo.com / ${DEMO_PASSWORD}`);
}

(async () => {
  const cmd = process.argv[2];
  if (!["admin", "demo"].includes(cmd)) {
    console.log("Usage: node src/scripts/seed.js <admin|demo>");
    process.exit(1);
  }
  try {
    if (dns.getServers().every((s) => s === "127.0.0.1" || s === "::1")) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    }
    await mongoose.connect(process.env.MONGODB_CONN_URI);
    if (cmd === "admin") await seedAdmin();
    else await seedDemo();
  } catch (err) {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
