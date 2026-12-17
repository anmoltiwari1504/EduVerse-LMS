// Static placeholder data so the admin UI renders. Replace with API data later.
export const stats = [
  { label: "Total Students", value: "12,480", delta: "+8.2%", up: true, icon: "🎓" },
  { label: "Instructors", value: "142", delta: "+3.1%", up: true, icon: "🧑‍🏫" },
  { label: "Active Courses", value: "86", delta: "+5", up: true, icon: "📚" },
  { label: "Revenue (Month)", value: "₹4.82L", delta: "-1.4%", up: false, icon: "💰" },
];

export const users = [
  { id: 1, name: "Anmol tiwari", email: "anmol@mail.com", role: "student", college: "IIT Indore", city: "indore", status: "active", joined: "12 Aug 2026" },
  { id: 2, name: "Bhavesh Joshi", email: "bhavesh@mail.com", role: "student", college: "NIT Jaipur", city: "Jaipur", status: "active", joined: "03 Sep 2026" },
  { id: 3, name: "Riya Sharma", email: "riya@mail.com", role: "student", college: "DU", city: "Delhi", status: "blocked", joined: "21 Jul 2026" },
  { id: 4, name: "Kunal Mehta", email: "kunal@mail.com", role: "instructor", college: "BITS Pilani", city: "Pilani", status: "pending", joined: "28 Sep 2026" },
  { id: 5, name: "Sneha Rao", email: "sneha@mail.com", role: "student", college: "VIT Vellore", city: "Vellore", status: "active", joined: "30 Sep 2026" },
  { id: 6, name: "Arjun Nair", email: "arjun@mail.com", role: "instructor", college: "IIIT Hyderabad", city: "Hyderabad", status: "active", joined: "14 Jun 2026" },
  { id: 7, name: "Priya Singh", email: "priya@mail.com", role: "student", college: "LPU", city: "Jalandhar", status: "pending", joined: "02 Oct 2026" },
  { id: 8, name: "Rahul Gupta", email: "rahul@mail.com", role: "admin", college: "—", city: "Noida", status: "active", joined: "01 Jan 2026" },
];

export const instructors = [
  { id: 4, name: "Kunal Mehta", email: "kunal@mail.com", expertise: "Machine Learning", courses: 0, students: 0, status: "pending" },
  { id: 6, name: "Arjun Nair", email: "arjun@mail.com", expertise: "Web Development", courses: 6, students: 2140, status: "active" },
  { id: 9, name: "Neha Kapoor", email: "neha@mail.com", expertise: "UI / UX Design", courses: 4, students: 1380, status: "active" },
  { id: 10, name: "Vikram Rao", email: "vikram@mail.com", expertise: "DSA & Algorithms", courses: 8, students: 3920, status: "active" },
  { id: 11, name: "Isha Malhotra", email: "isha@mail.com", expertise: "AWS & DevOps", courses: 0, students: 0, status: "pending" },
  { id: 12, name: "Dev Patel", email: "dev@mail.com", expertise: "React", courses: 3, students: 760, status: "blocked" },
];

export const courses = [
  { id: 1, title: "Full-Stack Web Development", instructor: "Arjun Nair", category: "Web", price: 4999, students: 2140, duration: "42 hrs", published: true },
  { id: 2, title: "Data Structures & Algorithms", instructor: "Vikram Rao", category: "DSA", price: 3999, students: 3920, duration: "60 hrs", published: true },
  { id: 3, title: "UI / UX Design Masterclass", instructor: "Neha Kapoor", category: "Design", price: 2999, students: 1380, duration: "28 hrs", published: true },
  { id: 4, title: "Machine Learning A–Z", instructor: "Kunal Mehta", category: "AI / ML", price: 5999, students: 0, duration: "55 hrs", published: false },
  { id: 5, title: "AWS Cloud Practitioner", instructor: "Isha Malhotra", category: "Cloud", price: 3499, students: 0, duration: "24 hrs", published: false },
  { id: 6, title: "React from Scratch", instructor: "Dev Patel", category: "Web", price: 2499, students: 760, duration: "20 hrs", published: true },
];

export const enrollments = [
  { id: 1, student: "Aman Verma", course: "Full-Stack Web Development", date: "01 Oct 2026", status: "active" },
  { id: 2, student: "Sneha Rao", course: "Data Structures & Algorithms", date: "30 Sep 2026", status: "active" },
  { id: 3, student: "Bhavesh Joshi", course: "UI / UX Design Masterclass", date: "27 Sep 2026", status: "completed" },
  { id: 4, student: "Priya Singh", course: "React from Scratch", date: "25 Sep 2026", status: "pending" },
  { id: 5, student: "Riya Sharma", course: "Full-Stack Web Development", date: "19 Sep 2026", status: "cancelled" },
];

export const activity = [
  { text: "Kunal Mehta applied as an instructor", time: "2 hrs ago", dot: "#f59e0b" },
  { text: "Sneha Rao enrolled in DSA", time: "5 hrs ago", dot: "#22c55e" },
  { text: "Riya Sharma was blocked", time: "Yesterday", dot: "#ef4444" },
  { text: "New course “AWS Cloud Practitioner” submitted", time: "Yesterday", dot: "#818cf8" },
  { text: "Arjun Nair published “Full-Stack Web Dev”", time: "2 days ago", dot: "#22c55e" },
];

// bars for the revenue / signups chart (UI only)
export const monthly = [
  { m: "May", v: 42 }, { m: "Jun", v: 55 }, { m: "Jul", v: 48 }, { m: "Aug", v: 70 },
  { m: "Sep", v: 82 }, { m: "Oct", v: 64 },
];
