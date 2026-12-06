// Zod for schema validation, loaded as an ES module.
import { z } from "https://esm.sh/zod@3.23.8";

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */
lucide.createIcons();

const notyf = new Notyf({
  duration: 3500,
  position: { x: "right", y: "top" },
  dismissible: true,
  ripple: true,
});

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const $ = (sel) => document.querySelector(sel);
const form = $("#loginForm");
const emailInput = $("#email");
const passwordInput = $("#password");
const submitBtn = $("#submitBtn");
const card = $("#card");

/* ------------------------------------------------------------------ */
/* Theme toggle (persisted, defaults to system preference)             */
/* ------------------------------------------------------------------ */
const root = document.documentElement;
const savedTheme = localStorage.getItem("theme");
const systemTheme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
root.dataset.theme = savedTheme ?? systemTheme;

$("#themeToggle").addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  localStorage.setItem("theme", next);
});

/* ------------------------------------------------------------------ */
/* Animations (GSAP)                                                   */
/* ------------------------------------------------------------------ */
if (!prefersReducedMotion) {
  gsap.timeline({ defaults: { ease: "power3.out" } })
    .from(card, { y: 40, opacity: 0, scale: 0.97, duration: 0.8 })
    .from(".logo", { scale: 0, rotate: -90, duration: 0.6, ease: "back.out(2)" }, "-=0.5")
    .from(".card__header h1, .subtitle", { y: 12, opacity: 0, stagger: 0.08, duration: 0.5 }, "-=0.3")
    .from(".social .btn, .divider, .field, .checkbox, #submitBtn, .footer-text, .demo-hint",
      { y: 14, opacity: 0, stagger: 0.05, duration: 0.45, clearProps: "transform,opacity" }, "-=0.3");

  // Floating background blobs
  gsap.utils.toArray(".blob").forEach((blob, i) => {
    gsap.to(blob, {
      x: gsap.utils.random(-120, 120),
      y: gsap.utils.random(-90, 90),
      scale: gsap.utils.random(0.85, 1.2),
      duration: gsap.utils.random(8, 12),
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      delay: i * 0.6,
    });
  });

  // Subtle 3D tilt on pointer move (desktop only)
  if (window.matchMedia("(pointer: fine)").matches) {
    window.addEventListener("pointermove", (e) => {
      const rx = (e.clientY / window.innerHeight - 0.5) * -4;
      const ry = (e.clientX / window.innerWidth - 0.5) * 4;
      gsap.to(card, { rotateX: rx, rotateY: ry, transformPerspective: 1200, duration: 0.8, ease: "power2.out" });
    });
  }
}

const shake = (el) => {
  if (prefersReducedMotion) return;
  gsap.fromTo(el, { x: 0 }, { x: 8, duration: 0.07, repeat: 5, yoyo: true, ease: "power1.inOut", clearProps: "x" });
};

/* ------------------------------------------------------------------ */
/* Validation (Zod)                                                    */
/* ------------------------------------------------------------------ */
const schema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required").min(8, "Password must be at least 8 characters"),
});

const fieldSchemas = schema.shape;

function setFieldState(name, message) {
  const field = document.querySelector(`[data-field="${name}"]`);
  const input = field.querySelector("input");
  const error = field.querySelector(".error");
  error.textContent = message ?? "";
  field.classList.toggle("is-invalid", Boolean(message));
  field.classList.toggle("is-valid", !message && input.value.length > 0);
  input.setAttribute("aria-invalid", Boolean(message));
}

function validateField(name) {
  const value = form.elements[name].value;
  const result = fieldSchemas[name].safeParse(value);
  setFieldState(name, result.success ? null : result.error.issues[0].message);
  return result.success;
}

// Validate on blur; re-validate live once a field has been touched.
const touched = new Set();
for (const name of ["email", "password"]) {
  const input = form.elements[name];
  input.addEventListener("blur", () => {
    if (input.value) touched.add(name);
    if (touched.has(name)) validateField(name);
  });
  input.addEventListener("input", () => {
    if (touched.has(name)) validateField(name);
  });
}

/* ------------------------------------------------------------------ */
/* Password visibility + Caps Lock detection                           */
/* ------------------------------------------------------------------ */
const toggleBtn = $("#togglePassword");
toggleBtn.addEventListener("click", () => {
  const show = passwordInput.type === "password";
  passwordInput.type = show ? "text" : "password";
  toggleBtn.setAttribute("aria-pressed", String(show));
  toggleBtn.setAttribute("aria-label", show ? "Hide password" : "Show password");
  passwordInput.focus();
});

const capsWarning = $("#caps-warning");
const updateCaps = (e) => {
  if (typeof e.getModifierState === "function") {
    capsWarning.hidden = !e.getModifierState("CapsLock");
  }
};
passwordInput.addEventListener("keydown", updateCaps);
passwordInput.addEventListener("keyup", updateCaps);
passwordInput.addEventListener("blur", () => (capsWarning.hidden = true));

/* ------------------------------------------------------------------ */
/* Remember me: prefill saved email                                    */
/* ------------------------------------------------------------------ */
const rememberedEmail = localStorage.getItem("rememberedEmail");
if (rememberedEmail) {
  emailInput.value = rememberedEmail;
  $("#remember").checked = true;
}

/* ------------------------------------------------------------------ */
/* Mock auth API — replace with a real fetch() to your backend         */
/* ------------------------------------------------------------------ */
function fakeLogin({ email, password }) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (email.toLowerCase() === "demo@aurora.dev" && password === "password123") {
        resolve({ name: "Demo User" });
      } else {
        reject(new Error("Invalid email or password"));
      }
    }, 1200);
  });
}

/* ------------------------------------------------------------------ */
/* Submit                                                              */
/* ------------------------------------------------------------------ */
const setLoading = (loading) => {
  submitBtn.classList.toggle("is-loading", loading);
  submitBtn.querySelector(".btn__label").textContent = loading ? "Signing in…" : "Sign in";
  submitBtn.setAttribute("aria-busy", String(loading));
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  touched.add("email").add("password");

  const data = { email: emailInput.value, password: passwordInput.value };
  const result = schema.safeParse(data);

  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    setFieldState("email", errors.email?.[0]);
    setFieldState("password", errors.password?.[0]);
    shake(card);
    form.querySelector(".is-invalid input")?.focus();
    return;
  }

  setFieldState("email", null);
  setFieldState("password", null);
  setLoading(true);

  try {
    const user = await fakeLogin(result.data);

    if ($("#remember").checked) localStorage.setItem("rememberedEmail", result.data.email);
    else localStorage.removeItem("rememberedEmail");

    notyf.success(`Welcome back, ${user.name}!`);
    if (!prefersReducedMotion) {
      confetti({ particleCount: 120, spread: 75, origin: { y: 0.6 }, colors: ["#7c5cff", "#00d4ff", "#ff4fd8"] });
    }
    submitBtn.querySelector(".btn__label").textContent = "Signed in";
    submitBtn.classList.remove("is-loading");
  } catch (err) {
    setLoading(false);
    notyf.error(err.message);
    setFieldState("password", err.message);
    shake(card);
    passwordInput.select();
  }
});

/* ------------------------------------------------------------------ */
/* Placeholder actions                                                 */
/* ------------------------------------------------------------------ */
document.querySelectorAll("[data-provider]").forEach((btn) =>
  btn.addEventListener("click", () => notyf.open({
    type: "success",
    message: `Redirecting to ${btn.dataset.provider}…`,
  }))
);

$("#forgotLink").addEventListener("click", (e) => {
  e.preventDefault();
  const result = fieldSchemas.email.safeParse(emailInput.value);
  if (result.success) notyf.success(`Reset link sent to ${result.data}`);
  else {
    touched.add("email");
    validateField("email");
    emailInput.focus();
  }
});
