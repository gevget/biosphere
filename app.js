(() => {
  const root = document.documentElement;
  const toggle = document.querySelector(".theme-toggle");
  const mobileNav = document.querySelector(".mobile-nav");
  const savedTheme = localStorage.getItem("biospheredental-theme");

  if (savedTheme === "light" || savedTheme === "dark") {
    root.dataset.theme = savedTheme;
  }

  const updateThemeLabel = () => {
    toggle.setAttribute(
      "aria-label",
      root.dataset.theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"
    );
  };

  updateThemeLabel();
  toggle.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("biospheredental-theme", root.dataset.theme);
    updateThemeLabel();
  });

  mobileNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => { mobileNav.open = false; });
  });

  document.querySelectorAll(".nav-dropdown").forEach((dropdown) => {
    const positionPanel = () => {
      if (!dropdown.open) return;
      const panel = dropdown.querySelector(".nav-dropdown__panel");
      const summary = dropdown.querySelector("summary");
      const header = document.querySelector(".site-header");
      if (!panel || !summary || !header) return;
      const width = Math.min(panel.getBoundingClientRect().width || 360, window.innerWidth - 32);
      const left = Math.max(16, Math.min(summary.getBoundingClientRect().left, window.innerWidth - width - 16));
      panel.style.top = `${header.getBoundingClientRect().bottom}px`;
      panel.style.left = `${left}px`;
    };
    dropdown.addEventListener("toggle", () => {
      if (!dropdown.open) return;
      document.querySelectorAll(".nav-dropdown").forEach((other) => {
        if (other !== dropdown) other.open = false;
      });
      positionPanel();
    });
    window.addEventListener("resize", positionPanel);
    window.addEventListener("scroll", positionPanel, { passive: true });
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-header")) {
      document.querySelectorAll(".nav-dropdown[open]").forEach((dropdown) => { dropdown.open = false; });
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      document.querySelectorAll(".nav-dropdown[open]").forEach((dropdown) => { dropdown.open = false; });
      mobileNav.open = false;
    }
  });

  const contactDialog = document.querySelector("[data-contact-dialog]");
  let contactOpener = null;
  document.querySelectorAll("[data-contact-open]").forEach((trigger) => {
    trigger.addEventListener("click", (event) => {
      if (!contactDialog?.showModal) return;
      event.preventDefault();
      contactOpener = trigger;
      document.querySelectorAll(".nav-dropdown[open]").forEach((dropdown) => { dropdown.open = false; });
      if (mobileNav) mobileNav.open = false;
      contactDialog.showModal();
      contactDialog.querySelector("input")?.focus({ preventScroll: true });
    });
  });
  contactDialog?.querySelector("[data-contact-close]")?.addEventListener("click", () => contactDialog.close());
  contactDialog?.addEventListener("click", (event) => {
    if (event.target === contactDialog) contactDialog.close();
  });
  contactDialog?.addEventListener("close", () => contactOpener?.focus({ preventScroll: true }));

  document.querySelectorAll("[data-contact-form]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const values = new FormData(form);
      const lines = [
        `Имя: ${values.get("name") || ""}`,
        `Телефон: ${values.get("tel") || values.get("phone") || ""}`,
        `Тема: ${values.get("topic") || ""}`,
        `Вопрос: ${values.get("message") || ""}`,
      ].filter((line) => !line.endsWith(": "));
      const subject = encodeURIComponent("Запись на консультацию · Biosphere Dental");
      const body = encodeURIComponent(lines.join("\n"));
      const status = form.querySelector("[data-form-status]");
      if (status) status.textContent = "Открылось почтовое приложение с заполненным запросом. Проверьте письмо и отправьте его.";
      window.location.href = `mailto:info@biospheredental.ru?subject=${subject}&body=${body}`;
    });
  });

  document.querySelectorAll("[data-slider]").forEach((slider) => {
    const name = slider.dataset.slider;
    const firstSlide = slider.firstElementChild;
    const step = () => firstSlide.getBoundingClientRect().width + parseFloat(getComputedStyle(slider).columnGap || "0");

    document.querySelector(`[data-slider-prev="${name}"]`)?.addEventListener("click", () => {
      slider.scrollBy({ left: -step(), behavior: "smooth" });
    });
    document.querySelector(`[data-slider-next="${name}"]`)?.addEventListener("click", () => {
      slider.scrollBy({ left: step(), behavior: "smooth" });
    });
  });

  const principles = document.querySelector(".principles");
  const principleItems = [...document.querySelectorAll("[data-reveal-item]")];
  if (principles && principleItems.length && "IntersectionObserver" in window) {
    principles.dataset.revealReady = "";
    const revealObserver = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      principleItems.forEach((item, index) => {
        window.setTimeout(() => item.classList.add("is-visible"), index * 160);
      });
      revealObserver.disconnect();
    }, { threshold: 0.18 });
    revealObserver.observe(principles);
  }

  const journeySteps = [...document.querySelectorAll("[data-journey-step]")];
  const journeyVisuals = [...document.querySelectorAll("[data-journey-visual]")];
  const journeyCopies = [...document.querySelectorAll("[data-journey-copy]")];
  const journeyLinks = [...document.querySelectorAll("[data-journey-link]")];
  const journeyProgress = [...document.querySelectorAll("[data-journey-progress]")];
  const journeyCaption = document.querySelector("[data-journey-caption]");
  const setJourneyStep = (index) => {
    journeyVisuals.forEach((visual) => {
      const active = visual.dataset.journeyVisual === String(index);
      visual.classList.toggle("is-active", active);
      visual.setAttribute("aria-hidden", String(!active));
    });
    journeyCopies.forEach((copy) => {
      const active = copy.dataset.journeyCopy === String(index);
      copy.classList.toggle("is-active", active);
      copy.setAttribute("aria-hidden", String(!active));
    });
    journeyLinks.forEach((link) => {
      const active = link.dataset.journeyLink === String(index);
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    });
    journeyProgress.forEach((segment) => segment.classList.toggle("is-active", segment.dataset.journeyProgress === String(index)));
    if (journeyCaption) journeyCaption.textContent = String(index + 1).padStart(2, "0");
  };
  setJourneyStep(0);
  journeyLinks.forEach((link) => link.addEventListener("click", () => {
    const target = journeySteps[Number(link.dataset.journeyLink)];
    target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
  }));
  if (journeySteps.length && journeyVisuals.length && "IntersectionObserver" in window) {
    const journeyObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        setJourneyStep(Number(entry.target.dataset.journeyStep));
      });
    }, { rootMargin: "-34% 0px -34% 0px", threshold: 0 });
    journeySteps.forEach((step) => journeyObserver.observe(step));
  }

  const doctorSteps = [...document.querySelectorAll("[data-doctor-step]")];
  const doctorVisuals = [...document.querySelectorAll("[data-doctor-visual]")];
  const doctorCopies = [...document.querySelectorAll("[data-doctor-copy]")];
  const doctorLinks = [...document.querySelectorAll("[data-doctor-link]")];
  const doctorCaption = document.querySelector("[data-doctor-caption]");
  const setDoctorStep = (index) => {
    doctorVisuals.forEach((visual) => {
      const active = visual.dataset.doctorVisual === String(index);
      visual.classList.toggle("is-active", active);
      visual.setAttribute("aria-hidden", String(!active));
    });
    doctorCopies.forEach((copy) => {
      const active = copy.dataset.doctorCopy === String(index);
      copy.classList.toggle("is-active", active);
      copy.setAttribute("aria-hidden", String(!active));
    });
    doctorLinks.forEach((link) => {
      const active = link.dataset.doctorLink === String(index);
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    });
    if (doctorCaption) doctorCaption.textContent = String(index + 1).padStart(2, "0");
  };
  if (doctorSteps.length && doctorVisuals.length) {
    setDoctorStep(0);
    doctorLinks.forEach((link) => link.addEventListener("click", () => {
      const target = doctorSteps[Number(link.dataset.doctorLink)];
      target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
    }));
    if ("IntersectionObserver" in window) {
      const doctorObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setDoctorStep(Number(entry.target.dataset.doctorStep));
        });
      }, { rootMargin: "-34% 0px -34% 0px", threshold: 0 });
      doctorSteps.forEach((step) => doctorObserver.observe(step));
    }
  }

  document.querySelector(".contact-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const body = [
      `Имя: ${formData.get("name")}`,
      `Телефон: ${formData.get("phone")}`,
      `Интересует: ${formData.get("topic")}`
    ].join("\n");
    const subject = encodeURIComponent("Заявка в Biosphere Dental");
    window.location.href = `mailto:info@biospheredental.ru?subject=${subject}&body=${encodeURIComponent(body)}`;
  });

  document.querySelector("#year").textContent = new Date().getFullYear();
})();
