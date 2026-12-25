const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const header = document.querySelector(".header");
const menuToggle = document.getElementById("toggle-menu");
const navLinks = Array.from(document.querySelectorAll(".header__link"));
const skeleton = document.querySelector(".skeleton");
const startedAt = performance.now();
const hideSkeleton = () => {
  if (skeleton) {
    skeleton.classList.add("skeleton--done");
  }
};
if (skeleton && sessionStorage.getItem("axis-skeleton")) {
  skeleton.remove();
} else if (skeleton) {
  sessionStorage.setItem("axis-skeleton", "1");
  window.addEventListener("load", () => {
    const wait = Math.max(0, 1500 - (performance.now() - startedAt));
    setTimeout(hideSkeleton, wait);
  });
  setTimeout(hideSkeleton, 2600);
}
const closeButton = document.querySelector(".page-close");
if (closeButton) {
  closeButton.addEventListener("click", () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = "index.html";
    }
  });
}
const canvas = document.querySelector(".stars");
if (canvas) {
  const ctx = canvas.getContext("2d");
  const layers = [
    { count: 90, size: 1, speed: 0.08, alpha: 0.55 },
    { count: 60, size: 1.6, speed: 0.16, alpha: 0.75 },
    { count: 34, size: 2.3, speed: 0.28, alpha: 0.95 }
  ];
  let stars = [];
  let width = 0;
  let height = 0;
  let ticking = false;
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 9301 + 49297) % 233280;
      return value / 233280;
    };
  };
  const buildStars = () => {
    const random = seeded(20261215);
    stars = [];
    layers.forEach((layer) => {
      for (let i = 0; i < layer.count; i++) {
        stars.push({
          x: random(),
          y: random(),
          size: layer.size * (0.7 + random() * 0.6),
          speed: layer.speed,
          alpha: layer.alpha * (0.65 + random() * 0.35)
        });
      }
    });
  };
  const drawStars = () => {
    ctx.clearRect(0, 0, width, height);
    const scroll = prefersReducedMotion ? 0 : window.scrollY;
    stars.forEach((star) => {
      const x = star.x * width;
      const y = ((star.y * height - scroll * star.speed) % height + height) % height;
      ctx.beginPath();
      ctx.arc(x, y, star.size, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255," + star.alpha + ")";
      ctx.fill();
    });
    ticking = false;
  };
  const resizeStars = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawStars();
  };
  buildStars();
  resizeStars();
  window.addEventListener("resize", resizeStars);
  window.addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(drawStars);
    }
  }, { passive: true });
}
const backToTop = document.createElement("button");
backToTop.type = "button";
backToTop.className = "back-to-top";
backToTop.setAttribute("aria-label", "العودة للأعلى");
backToTop.textContent = "\u2191";
document.body.append(backToTop);
backToTop.addEventListener("click", () => {
  window.scrollTo({
    top: 0,
    behavior: prefersReducedMotion ? "auto" : "smooth"
  });
});
const updateOnScroll = () => {
  header.classList.toggle("header--scrolled", window.scrollY > 10);
  backToTop.classList.toggle("back-to-top--visible", window.scrollY > 600);
};
let scrollTicking = false;
window.addEventListener("scroll", () => {
  if (scrollTicking) {
    return;
  }
  scrollTicking = true;
  window.requestAnimationFrame(() => {
    updateOnScroll();
    scrollTicking = false;
  });
}, { passive: true });
updateOnScroll();
if (menuToggle) {
  const syncMenuState = () => {
    menuToggle.setAttribute("aria-expanded", String(menuToggle.checked));
  };
  const closeMenu = () => {
    menuToggle.checked = false;
    syncMenuState();
  };
  menuToggle.addEventListener("change", syncMenuState);
  navLinks.forEach((link) => {
    link.addEventListener("click", closeMenu);
  });
  document.addEventListener("click", (event) => {
    if (menuToggle.checked && !event.target.closest(".header")) {
      closeMenu();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });
}
const setupTyping = (element) => {
  const fullText = element.textContent.trim();
  const typed = document.createElement("span");
  const rest = document.createElement("span");
  rest.textContent = fullText;
  rest.style.visibility = "hidden";
  typed.style.borderInlineEnd = "2px solid currentColor";
  element.textContent = "";
  element.append(typed, rest);
  return () => {
    let index = 0;
    const step = () => {
      index += 1;
      typed.textContent = fullText.slice(0, index);
      rest.textContent = fullText.slice(index);
      if (index < fullText.length) {
        setTimeout(step, 45);
      } else {
        element.textContent = fullText;
      }
    };
    step();
  };
};
if (!prefersReducedMotion) {
  const typingStarters = new Map();
  document.querySelectorAll(".hero__accent, [data-typing]").forEach((element) => {
    typingStarters.set(element, setupTyping(element));
  });
  const typingObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) {
        return;
      }
      typingObserver.unobserve(entry.target);
      typingStarters.get(entry.target)();
    });
  }, { threshold: 0.6 });
  typingStarters.forEach((start, element) => {
    typingObserver.observe(element);
  });
}
const revealSelectors = [
  ".services__header",
  ".services__card",
  ".sectors__header",
  ".sectors__card",
  ".work__header",
  ".work__empty",
  ".about__header",
  ".about__text",
  ".about__person",
  ".about__value",
  ".contact__header",
  ".contact__fieldset",
  ".contact__btn"
];
if (!prefersReducedMotion) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) {
        return;
      }
      entry.target.classList.add("reveal--visible");
      revealObserver.unobserve(entry.target);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  revealSelectors.forEach((selector) => {
    document.querySelectorAll(selector).forEach((element, index) => {
      element.classList.add("reveal");
      element.style.setProperty("--reveal-delay", (index % 3) * 80 + "ms");
      revealObserver.observe(element);
    });
  });
}
const form = document.getElementById("contact-form");
if (form) {
  form.noValidate = true;
  const submitButton = form.querySelector(".contact__btn");
  const submitLabel = submitButton.textContent;
  const getValue = (data, name) => String(data.get(name) || "").trim();
  const toLatinDigits = (value) =>
    value.replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  const normalizeUrl = (value) =>
    /^https:\/\//i.test(value) ? value : "https://" + value;
  const isValidUrl = (value) => {
    if (value.length > 300 || /^http:\/\//i.test(value)) return false;
    try {
      const parsed = new URL(normalizeUrl(value));
      return parsed.protocol === "https:" && !parsed.username && !parsed.password &&
        parsed.hostname.includes(".") && parsed.hostname !== "localhost";
    } catch {
      return false;
    }
  };
  const validators = {
    name: (value) => (value.length >= 2 && value.length <= 100 ? "" : "من فضلك اكتب اسمك"),
    phone: (value) => {
      const digits = value.replace(/\D/g, "");
      return digits.length >= 8 && digits.length <= 15 ? "" : "رقم الموبايل غير صحيح";
    },
    email: (value) =>
      !value || (value.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) ? "" : "البريد الإلكتروني غير صحيح",
    company: (value) => (value.length >= 2 && value.length <= 120 ? "" : "اكتب اسم الشركة أو النشاط"),
    service: (value) => (value ? "" : "اختر الخدمة المطلوبة"),
    website: (value) => (!value || isValidUrl(value) ? "" : "الرابط غير صحيح"),
    message: (value) => (value.length >= 10 && value.length <= 2000 ? "" : "اكتب تفاصيل أكثر عن مشروعك")
  };
  const fields = Array.from(form.elements).filter((element) => validators[element.name]);
  const showError = (field, message) => {
    const wrapper = field.closest(".contact__field");
    let error = wrapper.querySelector(".contact__error");
    if (!message) {
      if (error) {
        error.remove();
      }
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
      return;
    }
    if (!error) {
      error = document.createElement("p");
      error.className = "contact__error";
      error.id = field.id + "-error";
      wrapper.append(error);
    }
    error.textContent = message;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", error.id);
  };
  const validateField = (field) => {
    const message = validators[field.name](field.value.trim());
    showError(field, message);
    return !message;
  };
  fields.forEach((field) => {
    field.addEventListener("blur", () => {
      validateField(field);
    });
    field.addEventListener("input", () => {
      if (field.hasAttribute("aria-invalid")) {
        validateField(field);
      }
    });
  });
  const privacyConsent = form.querySelector("#contact-privacy");
  const privacyError = form.querySelector("#contact-privacy-error");
  if (privacyConsent && privacyError) {
    privacyConsent.addEventListener("change", () => {
      if (privacyConsent.checked) {
        privacyError.textContent = "";
      }
    });
  }
  const phoneField = form.elements.phone;
  phoneField.addEventListener("input", () => {
    const cleaned = toLatinDigits(phoneField.value).replace(/[^\d+\s-]/g, "");
    if (cleaned !== phoneField.value) {
      phoneField.value = cleaned;
    }
  });
  const resetButton = () => {
    submitButton.disabled = false;
    submitButton.textContent = submitLabel;
  };
  window.addEventListener("pageshow", resetButton);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const invalidFields = fields.filter((field) => !validateField(field));
    if (invalidFields.length) {
      invalidFields[0].focus();
      return;
    }
    if (privacyConsent && !privacyConsent.checked) {
      privacyError.textContent = "يجب الموافقة على إرسال بياناتك للمتابعة.";
      privacyConsent.focus();
      return;
    }
    if (privacyError) privacyError.textContent = "";
    submitButton.disabled = true;
    submitButton.textContent = "جاري إرسال الطلب...";
    try {
      const payload = Object.fromEntries(new FormData(form).entries());
      if (payload.website) payload.website = normalizeUrl(String(payload.website).trim());
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error("contact_request_failed");
      const result = await response.json();
      if (!result.ok) throw new Error("contact_request_failed");
      form.reset();
      submitButton.textContent = "تم إرسال طلبك بنجاح";
      const note = form.querySelector(".contact__note");
      if (note) note.textContent = "وصلنا طلبك، وهنراجعه ونتواصل معك قريبًا.";
    } catch {
      submitButton.disabled = false;
      submitButton.textContent = submitLabel;
      const note = form.querySelector(".contact__note");
      if (note) note.textContent = "تعذر إرسال الطلب حاليًا. حاول مرة أخرى لاحقًا.";
    }
  });
}
