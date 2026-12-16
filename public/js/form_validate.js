// client-side form validation for when a user registers
const displayError = (form, message) => {
  let box = form.querySelector("#clientError");
  if (!box) {
    box = document.createElement("p");
    box.id = "clientError";
    box.className = "error";
    form.prepend(box);
  }
  box.textContent = message;
};

const USERNAME_RE = /^[A-Za-z0-9_]{3,50}$/;
const PASSWORD_RE =
  /^(?!.*\s)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

const registrationForm = document.getElementById("registration-form");
if (registrationForm) {
  const steps = registrationForm.querySelectorAll(".step");
  const backLink = document.querySelector(".back-btn");
  const passInput = registrationForm.elements.password;
  let currentStep = 0;

  const passRules = {
    length: (v) => v.length >= 8,
    uppercase: (v) => /[A-Z]/.test(v),
    number: (v) => /\d/.test(v),
    special: (v) => /[^A-Za-z0-9\s]/.test(v),
  };

  const setInvalid = (input, isInvalid) => {
    const wrap = input.closest("div");
    let tag = wrap.querySelector(".field-status");
    if (isInvalid && !tag) {
      tag = document.createElement("span");
      tag.className = "field-status";
      tag.textContent = "Invalid";
      wrap.querySelector("label").after(tag);
    }
    if (!isInvalid && tag) tag.remove();
    input.classList.toggle("invalid", isInvalid);
    input.setAttribute("aria-invalid", String(isInvalid));
  };

  const usernameProblem = (name) => {
    if (name.length < 3) return "Username must be at least 3 characters.";
    if (name.length > 50) return "Username must be 50 characters or fewer.";
    if (!/^[A-Za-z0-9_]+$/.test(name))
      return "Username can only use letters, numbers, and underscores.";
    return "";
  };

  const setFieldMessage = (input, message) => {
    const wrap = input.closest("div");
    wrap.querySelector(".field-error")?.remove();
    if (!message) return;

    const msg = document.createElement("p");
    msg.className = "field-error";
    msg.textContent = message;
    input.after(msg);
  };

  const validateStep = (i) => {
    const f = registrationForm.elements;

    if (i === 0) {
      const problem = usernameProblem(f.username.value.trim());
      setInvalid(f.username, Boolean(problem));
      setFieldMessage(f.username, problem);
      return !problem;
    }

    const checks = [
      [f.password, PASSWORD_RE.test(f.password.value)],
      [f.confirmPassword, f.password.value === f.confirmPassword.value],
    ];

    let ok = true;
    checks.forEach(([input, valid]) => {
      setInvalid(input, !valid);
      if (!valid) ok = false;
    });
    return ok;
  };

  const showStep = (i) => {
    steps.forEach((s, idx) => (s.hidden = idx !== i));
    backLink.hidden = i === 0;
    currentStep = i;
  };

  const goNext = async () => {
    if (!validateStep(currentStep)) return;

    if (currentStep === 0) {
      const usernameInput = registrationForm.elements.username;
      try {
        if (await usernameTaken(usernameInput.value.trim())) {
          setInvalid(usernameInput, true);
          setFieldMessage(usernameInput, "Username already taken.");
          return;
        }
      } catch (e) {
        setInvalid(usernameInput, true);
        setFieldMessage(
          usernameInput,
          "Could not check username. Please try again.",
        );
        return;
      }
      setFieldMessage(usernameInput, "");
    }

    showStep(currentStep + 1);
  };

  registrationForm
    .querySelectorAll(".next-btn")
    .forEach((btn) => btn.addEventListener("click", goNext));

  backLink.addEventListener("click", (e) => {
    e.preventDefault();
    showStep(currentStep - 1);
  });

  registrationForm.addEventListener("submit", (e) => {
    if (currentStep < steps.length - 1) {
      e.preventDefault();
      goNext();
      return;
    }

    const step0Ok = validateStep(0);
    const step1Ok = validateStep(1);
    if (!(step0Ok && step1Ok)) {
      e.preventDefault();
      showStep(step0Ok ? 1 : 0);
    }
  });

  passInput.addEventListener("input", () => {
    registrationForm.querySelectorAll(".pass-rules li").forEach((li) => {
      li.classList.toggle("met", passRules[li.dataset.rule](passInput.value));
    });
  });
}

const usernameTaken = async (name) => {
  const res = await fetch(
    `/check-username?username=${encodeURIComponent(name)}`,
  );
  if (!res.ok) throw new Error("Username availability check failed");
  const data = await res.json();
  if (typeof data.available !== "boolean")
    throw new Error("Invalid availability response");
  return !data.available;
};

const signinForm = document.getElementById("signin-form");
if (signinForm) {
  signinForm.addEventListener("submit", (e) => {
    const f = signinForm.elements;
    const problems = [];

    if (!USERNAME_RE.test(f.username.value.trim()))
      problems.push("Username must be 3-50 letters, digits, or underscores.");
    if (f.password.value.length === 0) problems.push("Password is required.");

    if (problems.length > 0) {
      e.preventDefault();
      displayError(signinForm, problems.join(" "));
    }
  });
}
