/*
  Seeds all 7 courses from Frontend/src/data/courseData.js into MongoDB if missing.
  Usage: node src/scripts/seedCourses.js
*/
const dns = require("dns");
const dotenv = require("dotenv");
dotenv.config();

const mongoose = require("mongoose");
const Course = require("../models/course.model");
const Lecture = require("../models/lecture.model");

const COURSES = [
  {
    slug: "mern-stack",
    title: "MERN Stack Development",
    category: "Web",
    level: "Intermediate",
    price: 8999,
    duration: "16 Weeks",
    instructor: "Bhavesh Joshi",
    thumbnail: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=1600&auto=format&fit=crop",
    description: "Master MongoDB, Express, React, and Node.js with production-grade projects, real-world architecture, and industry workflows.",
    lectures: [
      { section: "Frontend Foundations", title: "HTML, CSS & Modern JavaScript" },
      { section: "Frontend Foundations", title: "React Basics & Components" },
      { section: "Frontend Foundations", title: "State, Hooks & Routing" },
      { section: "Backend APIs", title: "Node.js & Express Fundamentals" },
      { section: "Backend APIs", title: "REST API Design & Authentication" },
      { section: "Database & Deployment", title: "MongoDB Schema Modeling & Deployment" },
    ],
  },
  {
    slug: "machine-learning",
    title: "Machine Learning Mastery",
    category: "AI / ML",
    level: "Intermediate",
    price: 9999,
    duration: "18 Weeks",
    instructor: "Dr. Aryan Mehta",
    thumbnail: "https://images.unsplash.com/photo-1527474305487-b87b222841cc?q=80&w=1600&auto=format&fit=crop",
    description: "Learn Python, data science, supervised & unsupervised algorithms, neural networks, and model deployment from scratch.",
    lectures: [
      { section: "Python & Data Foundations", title: "Python for Data Science" },
      { section: "Python & Data Foundations", title: "NumPy & Pandas Mastery" },
      { section: "Machine Learning Algorithms", title: "Linear & Logistic Regression" },
      { section: "Machine Learning Algorithms", title: "Decision Trees & Random Forests" },
      { section: "Deep Learning & Deployment", title: "Neural Networks & Model Deployment" },
    ],
  },
  {
    slug: "ui-ux-design",
    title: "UI/UX Design Professional",
    category: "Design",
    level: "Beginner",
    price: 5999,
    duration: "12 Weeks",
    instructor: "Ritika Sharma",
    thumbnail: "https://images.unsplash.com/photo-1559028012-481c04fa702d?q=80&w=1600&auto=format&fit=crop",
    description: "Design intuitive digital products with Figma, user research, wireframing, design systems, and real portfolio projects.",
    lectures: [
      { section: "Design Foundations", title: "Visual Hierarchy & Color Theory" },
      { section: "UX Process", title: "User Research, Personas & Wireframing" },
      { section: "Modern UI Systems", title: "Figma Components & Prototyping" },
    ],
  },
  {
    slug: "react-development",
    title: "React Development Bootcamp",
    category: "Web",
    level: "Intermediate",
    price: 6999,
    duration: "14 Weeks",
    instructor: "Bhavesh Joshi",
    thumbnail: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?q=80&w=1600&auto=format&fit=crop",
    description: "Build fast, scalable modern web apps using React, Hooks, Context, performance optimization, and clean architecture.",
    lectures: [
      { section: "React Foundations", title: "JSX, Props & State Management" },
      { section: "Modern React Hooks", title: "useEffect, useMemo & Custom Hooks" },
      { section: "Production React Apps", title: "Routing, Performance & Deployment" },
    ],
  },
  {
    slug: "dsa-mastery",
    title: "DSA Mastery",
    category: "DSA",
    level: "Intermediate",
    price: 7999,
    duration: "20 Weeks",
    instructor: "Rohan Kapoor",
    thumbnail: "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?q=80&w=1600&auto=format&fit=crop",
    description: "Crack top coding interviews by mastering arrays, recursion, trees, graphs, dynamic programming, and problem-solving patterns.",
    lectures: [
      { section: "Core Programming Logic", title: "Time & Space Complexity + Arrays" },
      { section: "Advanced Structures", title: "Trees, Heaps & Graphs" },
      { section: "Interview Patterns", title: "Dynamic Programming & Greedy" },
    ],
  },
  {
    slug: "aws-cloud",
    title: "AWS Cloud Engineering",
    category: "Cloud",
    level: "Intermediate",
    price: 8499,
    duration: "15 Weeks",
    instructor: "Rahul Verma",
    thumbnail: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1600&auto=format&fit=crop",
    description: "Master cloud architecture, EC2, S3, IAM, VPC networking, serverless workflows, and scalable production deployments.",
    lectures: [
      { section: "Cloud Foundations", title: "Cloud Computing & IAM Security" },
      { section: "Core AWS Services", title: "EC2, S3 & RDS Databases" },
      { section: "Deployment & Scaling", title: "VPC Networking, Lambda & CI/CD" },
    ],
  },
  {
    slug: "node-express-development",
    title: "Node & Express Development",
    category: "Web",
    level: "Intermediate",
    price: 6499,
    duration: "12 Weeks",
    instructor: "Vikram Patel",
    thumbnail: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?q=80&w=1600&auto=format&fit=crop",
    description: "Master backend engineering with Node.js, Express, REST APIs, JWT authentication, middleware, security, and production deployment.",
    lectures: [
      { section: "Node Foundations", title: "Event Loop, Streams & Modules" },
      { section: "Express Backend APIs", title: "Routing, Middleware & Validation" },
      { section: "Authentication & Deployment", title: "JWT Auth, Security & Deployment" },
    ],
  },
];

(async () => {
  try {
    if (dns.getServers().every((s) => s === "127.0.0.1" || s === "::1")) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    }
    await mongoose.connect(process.env.MONGODB_CONN_URI, { serverSelectionTimeoutMS: 10000 });

    let created = 0;
    for (const c of COURSES) {
      const { lectures, ...fields } = c;
      let doc = await Course.findOne({ slug: c.slug });
      if (!doc) {
        doc = await Course.create({ ...fields, isPublished: true });
        created += 1;
      } else if (!doc.isPublished) {
        doc.isPublished = true;
        await doc.save();
      }
      const existingLectures = await Lecture.countDocuments({ courseId: doc._id });
      if (existingLectures === 0 && lectures.length) {
        await Lecture.insertMany(
          lectures.map((l, idx) => ({
            courseId: doc._id,
            title: l.title,
            section: l.section,
            lectureOrder: idx + 1,
            isFreePreview: idx === 0,
          }))
        );
      }
    }
    console.log(`Courses synced: ${COURSES.length} total (${created} newly created).`);
  } catch (err) {
    console.error("seedCourses failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
