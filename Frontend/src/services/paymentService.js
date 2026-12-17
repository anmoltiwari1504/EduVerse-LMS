import API from "./api";

// readable message from an axios error (e.g. "You are already enrolled in this course")
const errorMessage = (err, fallback) => err?.response?.data?.message || err?.message || fallback;

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (document.getElementById("razorpay-script")) {
      resolve(!!window.Razorpay);
      return;
    }
    const script = document.createElement("script");
    script.id = "razorpay-script";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const applyCouponCode = (courseId, code) =>
  API.post("/payment/apply-coupon", { courseId, code }).then((r) => r.data);

export const initiatePayment = async (courseId, onSuccess, onFailure, couponCode) => {
  try {
    // 1. Create order on backend
    const { data } = await API.post("/payment/order", {
      courseId,
      ...(couponCode ? { couponCode } : {}),
    });

    // testing mode on the server: already enrolled, no checkout needed
    if (data.free) {
      if (onSuccess) onSuccess(data.enrollment);
      return;
    }

    const { orderId, amount, currency, courseName, key } = data;

    // 2. Load Razorpay script
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      if (onFailure) onFailure(new Error("Failed to load Razorpay checkout. Check your internet connection."));
      return;
    }

    // 3. Open Razorpay checkout (do not prefill or remember customer phone/email)
    const options = {
      key,
      amount,
      currency: currency || "INR",
      name: "EduVerse",
      description: courseName || "Course Enrollment",
      order_id: orderId,
      remember_customer: false,
      handler: async (response) => {
        try {
          // 4. Verify payment on backend
          const { data: verifyData } = await API.post("/payment/verify", {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            courseId,
          });
          if (verifyData.success) {
            if (onSuccess) onSuccess(verifyData.enrollment);
          } else {
            if (onFailure) onFailure(new Error("Payment verification failed."));
          }
        } catch (err) {
          if (onFailure) onFailure(new Error(errorMessage(err, "Payment verification failed.")));
        }
      },
      theme: { color: "#4f46e5" },
      modal: {
        ondismiss: () => {
          API.post("/payment/failed", { razorpay_order_id: orderId, reason: "Payment cancelled by user" }).catch(() => {});
          if (onFailure) onFailure(new Error("Payment cancelled by user."));
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on("payment.failed", (resp) => {
      const desc = resp?.error?.description || "Payment failed. Please try again.";
      API.post("/payment/failed", { razorpay_order_id: orderId, reason: desc }).catch(() => {});
      if (onFailure) onFailure(new Error(desc));
    });
    rzp.open();
  } catch (err) {
    if (onFailure) onFailure(new Error(errorMessage(err, "Could not start the payment.")));
  }
};

// The static course slug is the database slug (see all-7-courses.json), so no mapping is needed.
const DB_SLUG = {};

export const dbSlugFor = (staticSlug) => DB_SLUG[staticSlug] ?? staticSlug;

// Database course id for a static course slug. Resolves to null when the course is not in the database.
export const findCourseIdBySlug = async (staticSlug) => {
  try {
    const { data } = await API.get(`/course/${dbSlugFor(staticSlug)}`);
    return data?.course?._id ?? null;
  } catch (err) {
    if (err?.response?.status === 404) return null;
    throw err;
  }
};

// Whether the logged-in student owns the course. Anonymous visitors get false.
export const getCourseAccessBySlug = async (staticSlug) => {
  if (!localStorage.getItem("token")) return { courseId: null, hasAccess: false, enrollmentStatus: null };
  const courseId = await findCourseIdBySlug(staticSlug);
  if (!courseId) return { courseId: null, hasAccess: false, enrollmentStatus: null };
  const { data } = await API.get(`/course/${courseId}/access`);
  return { courseId, hasAccess: !!data?.hasAccess, enrollmentStatus: data?.status || null };
};

export const getPaymentHistory = () =>
  API.get("/payment/history").then((r) => r.data);
