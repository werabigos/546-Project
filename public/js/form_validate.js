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

  const validateStep = (i) => {
    const f = registrationForm.elements;
    const checks =
      i === 0
        ? [[f.username, USERNAME_RE.test(f.username.value.trim())]]
        : [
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

  const goNext = () => {
    if (validateStep(currentStep)) showStep(currentStep + 1);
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