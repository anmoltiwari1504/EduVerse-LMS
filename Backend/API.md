# EduVerse LMS – Backend API (Admin + Student)

Base URL: `http://localhost:1234/api/v1` (your `PORT`).
All responses are JSON: `{ "success": true, ... }` or `{ "success": false, "message": "..." }`.

## Setup

```bash
cd Backend
npm install
# .env needs: PORT, MONGODB_CONN_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
# plus (only for seeding):  ADMIN_EMAIL, ADMIN_PASSWORD     (see .env.example)
# optional:                 CLIENT_URL=http://localhost:5173   (comma separated for several origins)

npm run seed:admin     # creates your admin account from ADMIN_EMAIL / ADMIN_PASSWORD
npm run seed:demo      # LOCAL TESTING ONLY: admin + demo instructors, students, courses, enrollments
npm run server         # start with nodemon
```

Demo logins (after `seed:demo`): `aman@demo.com / Demo@123` (student with progress, certificates, study time),
`bhavesh@demo.com / Demo@123` (instructor), admin = your `ADMIN_EMAIL`.

## Auth model

* Every account lives in the `Visiter` collection and now has `role` (`student | instructor | admin`) and
  `status` (`active | pending | blocked | rejected`).
* Login returns `accessToken` (15 min) + sets an httpOnly `refreshToken` cookie (7 days).
  Send the access token as `Authorization: Bearer <token>`.
* When any API answers `401` with `"code": "TOKEN_EXPIRED"`, call `POST /auth/refresh` (axios already has
  `withCredentials: true`), store the new `accessToken`, retry the request.
* The `visiter` object in login/register has `role` – use it to decide where to send the user
  (`admin` → `/admin`, `student` → `/student`).
* Admin accounts cannot self-register. Create the first one with `npm run seed:admin`, more from Admin → Users → Add user.
* Admins sign in only through `/admin-auth` (email + OTP + password), see below.

## Auth  `/auth`

| Method | Path | Auth | Body / notes |
|---|---|---|---|
| POST | `/register` | – | `{firstname, lastname, usermail, password, role?: "student"\|"instructor"}`. Instructors get `status: pending`, **no token** (`pendingApproval: true`) until an admin approves. |
| POST | `/login` | – | `{usermail, password}` → `{accessToken, visiter}`. 404 unknown user, 401 wrong password, 403 blocked / pending / rejected. |
| POST | `/refresh` | cookie | → `{accessToken, visiter}` |
| POST | `/logout` | – | clears the refresh cookie |
| GET | `/me` | any | current user |
| PUT | `/me` | any | `firstname, lastname, usermail, userphone, dob, collegename, edulevel ("UG"/"PG"), graduationcourse, city, avatar, expertise` – used by **Student → Profile** and **Admin → Settings → Profile**. |
| PUT | `/change-password` | any | `{currentPassword, newPassword}` |

## Admin sign-in (email → OTP → password)  `/admin-auth`

Admins **cannot** use `POST /auth/login` any more (it answers `404 User Not Found`, exactly like an unknown email).
They sign in through three public, rate-limited steps:

| Step | Method + path | Body | Result |
|---|---|---|---|
| 1 | `POST /admin-auth/request-otp` | `{email}` | Always `200` with the same message, whether or not the email is an admin (no email enumeration). If it is an active admin, a 6-digit code is e-mailed to `ADMIN_OTP_EMAIL` (or the admin's own email). Returns `{expiresInSeconds, resendAfterSeconds}`. |
| 2 | `POST /admin-auth/verify-otp` | `{email, code}` | `{otpToken}` (valid 10 min, single use). Every failure returns the same `400 OTP_INVALID`. |
| 3 | `POST /admin-auth/login` | `{otpToken, password}` | `{accessToken, visiter}` + httpOnly refresh cookie (**12 h** admin session, `ADMIN_SESSION_HOURS`). |

Security rules enforced on the server:
* the code is stored only as an HMAC, expires in 5 min (`OTP_TTL_MINUTES`), works once, and a newer code kills the older one
* 5 wrong codes burn the code; 5 wrong passwords burn the verification (start again)
* 1 code per 60 s and 5 per hour per email (`429`, with `retryAfter` seconds), plus per-IP limits on all three endpoints
* the e-mail shows the requester IP, device and time
* if the mail cannot be sent, the code is discarded so the admin can retry immediately

Local development without SMTP: the email is printed in the backend terminal instead of being sent
(this fallback is disabled when `NODE_ENV=production`, where missing SMTP settings raise an error).

Frontend: `/anmol/login` is the form, `RequireAdmin` guards every `/admin/*` page, and `services/api.js` silently refreshes the 15-minute access token.

## Student  `/student`  (role: student)

| Method | Path | UI | Notes |
|---|---|---|---|
| GET | `/dashboard?tz=Asia/Kolkata` | Dashboard | `stats` (enrolledCourses, hoursLearned, completedLessons, certificates – each `{value, change}` where `change` = gained this month), `streak`, `highlight` (banner course), `continueLearning` (top 3), `upcoming`, `weeklyStudy` (Mon–Sun hours), `assignments` (4). |
| GET | `/courses?status=active\|completed&search=` | My Courses | each: `title, slug, thumbnail, instructor, category, status, progress, completedLessons, totalLessons, nextLesson, ...` |
| GET | `/courses/:courseId` | Learn page | course + `lectures[{id,title,videoUrl,notes,order,completed}]`. 403 if not enrolled. |
| POST | `/courses/:courseId/lectures/:lectureId/complete` | Learn page | body `{completed: true\|false}` → `{progress, completedLessons, totalLessons, status, certificate}`. Finishing the last lecture marks the course `completed` and **issues a certificate automatically**. |
| POST | `/study-time?tz=` | Learn page | `{minutes, courseId?}` – call it every few minutes while the student watches (feeds *Hours learned*, *Weekly study*, *streak*). |
| GET | `/assignments?status=pending\|submitted\|graded\|missed&search=` | Assignments | status is derived: submitted → `submitted/graded`, no submission + past due → `missed`. |
| POST | `/assignments/:assignmentId/submit` | Assignments | `{content?, fileUrl?}` (one is required). Re-submit allowed until the deadline / until graded. |
| GET | `/certificates` , `/certificates/:id` | Certificates | `{id, courseTitle, studentName, code, issuedAt}` – generate the PDF on the frontend. |

## Public / enrolling  `/course`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/` | – | published courses. `?search=&category=&level=&sort=newest\|price_asc\|price_desc\|title&page=&limit=` → each has `students`, `lessons`. |
| GET | `/categories` | – | |
| GET | `/:idOrSlug` | optional | course + `outline` (titles only) + `enrolled` (true when a student token is sent and they own it). Works with the frontend slug (`mern-stack-development`). |
| POST | `/:courseId/enroll` | student | free courses only (price 0). Paid courses return **402** – pay through `/payment` (see "Payments" below). |
| GET | `/:courseId/access` | any | `{hasAccess}` |
| GET | `/:courseId/lectures` | enrolled / admin | lectures with video links |

## Admin  `/admin`  (role: admin – every route)

**Dashboard**

* `GET /dashboard` → `stats` {students, instructors, activeCourses, revenue → `{value, change, unit: "percent"|"count"}`}, `revenueChart` (last 6 months `{month, year, amount}`), `recentActivity`, `pendingApprovals`, `latestEnrollments`
* `GET /activity?limit=` → full activity feed

**Users** – `GET /users?search=&role=&status=&page=&limit=` → `{users, total, page, pages}` · `GET /users/export` (CSV) · `GET /users/:id` (+enrollments) · `POST /users` · `PUT /users/:id` · `PUT /user/block/:id` · `PUT /user/unblock/:id`
(you cannot block / demote yourself or block an admin)

**Instructors** – `GET /instructors?status=&search=` (each has `courses`, `students`) · `GET /instructors/pending` · `PUT /instructor/approve/:id` · `PUT /instructor/reject/:id`

**Courses** – `GET /courses?search=&category=&status=published|draft&page=` (each has `students`, `lessons`; response also has `categories`) · `POST /courses` `{title, description, instructor | instructorId, thumbnail?, category?, level?, price?, duration?, isPublished?}` · `GET /courses/:id` · `PUT /courses/:id` · `PUT /courses/:id/publish` · `PUT /courses/:id/unpublish` · `DELETE /courses/:id` (409 if it has enrollments – unpublish instead)

**Lectures** – `GET|POST /courses/:id/lectures` · `PUT|DELETE /lectures/:lectureId`  (`title, videoUrl, notes, lectureOrder`)

**Assignments** – `GET /assignments?courseId=` · `POST /courses/:id/assignments` `{title, description?, dueDate, maxScore?}` · `PUT|DELETE /assignments/:assignmentId` · `GET /assignments/:assignmentId/submissions` · `PUT /submissions/:submissionId/grade` `{grade, feedback?}`

**Enrollments** – `GET /enrollments?search=&status=&courseId=&userId=&page=` · `GET /enrollments/export` (CSV) · `PUT /enrollments/:id/cancel` · `PUT /enrollments/:id/status` `{status}`

**Settings** – `GET|PUT /settings` `{allowRegistrations, autoApproveInstructors, emailNotifications, maintenanceMode}`
* `allowRegistrations: false` → `/auth/register` returns 403.
* `autoApproveInstructors: true` → new instructors are active immediately.
* `maintenanceMode: true` → students/public get `503 {code: "MAINTENANCE"}`; admins keep working.
* `emailNotifications` is only stored for now (there is no email sender yet).

CSV downloads need the Bearer token, so fetch them with axios (`responseType: "blob"`) instead of a plain `<a href>`.

## Notes

* **Progress is computed**, not stored: `completed lectures ÷ lectures in the course`. Adding/removing lectures updates every student's percentage automatically.
* **Pagination** (`page`, `limit`) on list endpoints returns `{total, count, page, limit, pages}`.
* **Payments (Razorpay, student role):**
  1. `POST /payment/order` `{courseId}` (course id or slug) → creates a Razorpay order in paise with `notes {courseId, userId}` → `{orderId, amount, currency, key, courseName, coursePrice}`. 409 if already enrolled.
  2. The frontend opens Razorpay Checkout with that order, then calls `POST /payment/verify` `{razorpay_order_id, razorpay_payment_id, razorpay_signature, courseId}`.
  3. Verify checks the HMAC signature, that the order belongs to this course and student and has the right amount, and that the payment is `captured`. Only then is the enrollment created (201). Repeat calls return 200 without a duplicate.
  4. `GET /payment/history` → the student's enrollments with payment ids.
  * Keys come from `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `.env` only; the server refuses payment requests if they are missing.
* **Old accounts** created before this update get `role: student, status: active` automatically on server start.
* `src/models/User.model.js` is no longer used (login always used `Visiter`); it is left untouched.
* Ids: Mongo documents return `_id` (and `id` on users); both are accepted in URLs.

---

## Instructor (`/api/v1/instructor`)

Used by the "Start Teaching Today" page (`/become-instructor`) and the instructor dashboard (`/instructor`).

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/apply` | public | Submit an instructor application. Body: `firstname`, `lastname`, `usermail`, `password` (min 5), `expertise` (required), optional `userphone`, `city`. Creates a `pending` instructor unless Admin > Settings auto-approves instructors. Returns `201` with `pendingApproval: true`, or with `accessToken` when auto-approved. |
| GET | `/me` | instructor | Profile plus stats: `{ visiter, stats: { courses, published, students } }`. |
| PUT | `/profile` | instructor | Update `firstname`, `lastname`, `userphone`, `city`, `expertise`. |
| GET | `/courses` | instructor | Courses where `instructorId` is the signed-in instructor, each with a `students` count. |

Errors use the usual shape `{ success: false, message }`. Students and admins receive `403` on the instructor-only routes.

---

## Email verification (`/api/v1/auth/email`)

Used before sign-up (student register and instructor application). Codes are 6 digits, expire after 10 minutes (`EMAIL_CODE_TTL_MINUTES`), and are locked after 5 wrong attempts. At most 5 codes can be requested per address every 15 minutes.

| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/request-code` | `usermail` | Emails a code. `409` if the address already has an account. |
| POST | `/verify-code` | `usermail`, `code` | Returns `emailVerificationToken` (valid 30 minutes, bound to that address). |

`POST /auth/register` and `POST /instructor/apply` now require `emailVerificationToken`. Without a matching token they return `400` with `code: "EMAIL_NOT_VERIFIED"`.

## Notifications (`/api/v1/notifications`)

Any signed-in account. Lists notifications addressed to the account, plus those for its role (`admin`, `student`, `instructor`).

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Latest 30 notifications with `read` flags and `unreadCount`. |
| POST | `/read-all` | Mark all visible notifications as read for this account. |
| POST | `/:id/read` | Mark one notification as read. `404` if it is not visible to this account. |

Notifications are created for: a new instructor application (admins), an instructor approval or rejection (the instructor, who also gets an email), a new student account (welcome), a certificate issued, and an assignment graded.
