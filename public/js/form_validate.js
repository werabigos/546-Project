// client-side form validation for when a user registers
const displayError = (form, message) => {
  let box = form.querySelector("#clientError");
  if (!box) {
    box = document.createElement("p");
    box.id = "clientError";
    box.className = "error";
    box.setAttribute("role", "alert");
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
  const ruleItems = registrationForm.querySelectorAll(".pass-rules li");
  let currentStep = 0;

  const passRules = {
    length: (v) => v.length >= 8,
    uppercase: (v) => /[A-Z]/.test(v),
    lowercase: (v) => /[a-z]/.test(v),
    number: (v) => /\d/.test(v),
    special: (v) => /[^A-Za-z0-9\s]/.test(v),
    nospaces: (v) => v.length > 0 && !/\s/.test(v),
  };

  // screen reader text for each rule, plus a running count
  ruleItems.forEach((li) => {
    const state = document.createElement("span");
    state.className = "rule-state visually-hidden";
    state.textContent = " (not met)";
    li.append(state);
  });
  const ruleSummary = document.createElement("p");
  ruleSummary.className = "visually-hidden";
  ruleSummary.setAttribute("role", "status");
  registrationForm.querySelector(".pass-rules").after(ruleSummary);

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
    const errorId = `${input.id}-error`;
    const describedBy = (input.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .filter((id) => id && id !== errorId);
    wrap.querySelector(".field-error")?.remove();

    if (message) {
      const msg = document.createElement("p");
      msg.id = errorId;
      msg.className = "field-error";
      msg.setAttribute("role", "alert");
      msg.textContent = message;
      input.after(msg);
      describedBy.push(errorId);
    }

    if (describedBy.length) {
      input.setAttribute("aria-describedby", describedBy.join(" "));
    } else {
      input.removeAttribute("aria-describedby");
    }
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
      [
        f.password,
        PASSWORD_RE.test(f.password.value),
        "Password does not meet all the requirements.",
      ],
      [
        f.confirmPassword,
        f.password.value === f.confirmPassword.value,
        "Passwords do not match.",
      ],
    ];

    let ok = true;
    checks.forEach(([input, valid, message]) => {
      setInvalid(input, !valid);
      setFieldMessage(input, valid ? "" : message);
      if (!valid) ok = false;
    });
    return ok;
  };

  const showStep = (i) => {
    steps.forEach((s, idx) => (s.hidden = idx !== i));
    backLink.hidden = i === 0;
    currentStep = i;
    steps[i].querySelector("input").focus();
  };

  const focusFirstInvalid = () => {
    steps[currentStep].querySelector('[aria-invalid="true"]')?.focus();
  };

  const goNext = async () => {
    if (!validateStep(currentStep)) {
      focusFirstInvalid();
      return;
    }

    if (currentStep === 0) {
      const usernameInput = registrationForm.elements.username;
      try {
        if (await usernameTaken(usernameInput.value.trim())) {
          setInvalid(usernameInput, true);
          setFieldMessage(usernameInput, "Username already taken.");
          usernameInput.focus();
          return;
        }
      } catch (e) {
        setInvalid(usernameInput, true);
        setFieldMessage(
          usernameInput,
          "Could not check username. Please try again.",
        );
        usernameInput.focus();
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
      focusFirstInvalid();
    }
  });

  passInput.addEventListener("input", () => {
    let metCount = 0;
    ruleItems.forEach((li) => {
      const met = passRules[li.dataset.rule](passInput.value);
      li.classList.toggle("met", met);
      li.querySelector(".rule-state").textContent = met ? " (met)" : " (not met)";
      if (met) metCount++;
    });
    const summary = `${metCount} of ${ruleItems.length} password requirements met`;
    if (ruleSummary.textContent !== summary) ruleSummary.textContent = summary;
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