(() => {
  const normalizePath = (path) => path === "/" ? "/" : `${path.replace(/\/+$/, "")}/`;
  const currentPath = normalizePath(window.location.pathname);
  const header = document.querySelector(".site-header");
  if (header && currentPath !== "/") {
    const headerLinks = [...header.querySelectorAll(".desktop-nav a[href], .mobile-nav__panel a[href]")];
    const candidates = headerLinks.map((link) => ({
      link,
      path: normalizePath(new URL(link.href, window.location.origin).pathname),
    })).filter(({ path }) => path !== "/" && currentPath.startsWith(path));
    const longest = Math.max(0, ...candidates.map(({ path }) => path.length));
    candidates.filter(({ path }) => path.length === longest).forEach(({ link, path }) => {
      link.setAttribute("aria-current", path === currentPath ? "page" : "location");
      const dropdown = link.closest(".nav-dropdown, .mobile-nav__group");
      if (dropdown) {
        dropdown.dataset.current = "true";
        dropdown.querySelector("summary")?.setAttribute("aria-current", "location");
      }
    });
  }
  document.querySelectorAll("[data-tabs]").forEach((group) => {
    const tabs = [...group.querySelectorAll('[role="tab"]')];
    const panels = [...group.querySelectorAll('[role="tabpanel"]')];
    const activate = (tab) => {
      tabs.forEach((item) => { const selected = item === tab; item.setAttribute("aria-selected", String(selected)); item.tabIndex = selected ? 0 : -1; });
      panels.forEach((panel) => { panel.hidden = panel.id !== tab.getAttribute("aria-controls"); });
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => activate(tab));
      tab.addEventListener("keydown", (event) => {
        if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
        tabs[next].focus(); activate(tabs[next]);
      });
    });
  });
  const reveal = document.querySelectorAll(".ip-reveal");
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); }
    }), { threshold: .12 });
    reveal.forEach((element) => observer.observe(element));
  } else reveal.forEach((element) => element.classList.add("is-visible"));
  document.querySelectorAll(".mobile-nav a").forEach((link) => link.addEventListener("click", () => { const menu = document.querySelector(".mobile-nav"); if (menu) menu.open = false; }));
  document.querySelectorAll("[data-carousel]").forEach((carousel) => {
    const track = carousel.querySelector("[data-carousel-track]");
    const previous = carousel.querySelector("[data-carousel-prev]");
    const next = carousel.querySelector("[data-carousel-next]");
    if (!track || !previous || !next) return;
    const update = () => {
      previous.disabled = track.scrollLeft <= 1;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
    };
    const move = (direction) => {
      const card = track.querySelector(".ip-related-card") || track.firstElementChild;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      track.scrollBy({ left: direction * ((card?.getBoundingClientRect().width || track.clientWidth * .8) + gap), behavior });
    };
    previous.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });
  document.querySelectorAll("[data-case-filters]").forEach((group) => {
    const buttons = [...group.querySelectorAll("[data-filter]")];
    const cards = [...document.querySelectorAll("[data-case-card]")];
    buttons.forEach((button) => button.addEventListener("click", () => {
      const filter = button.dataset.filter;
      buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      cards.forEach((card) => { card.hidden = filter !== "all" && card.dataset.category !== filter; });
    }));
  });
  document.querySelectorAll("[data-price-search]").forEach((input) => {
    input.addEventListener("input", () => {
      const query = input.value.trim().toLocaleLowerCase("ru-RU");
      document.querySelectorAll("[data-price-row]").forEach((row) => {
        row.hidden = query.length > 0 && !row.dataset.search?.includes(query);
      });
      document.querySelectorAll(".ip-price-group").forEach((group) => {
        group.hidden = query.length > 0 && !group.querySelector("[data-price-row]:not([hidden])");
      });
    });
  });
  document.querySelectorAll("[data-anchor-nav]").forEach((nav) => {
    const links = [...nav.querySelectorAll('a[href^="#"]')];
    const targets = links.map((link) => document.querySelector(link.getAttribute("href"))).filter(Boolean);
    if (!targets.length) return;
    const activate = (target) => links.forEach((link) => {
      if (link.getAttribute("href") === `#${target.id}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    const update = () => {
      const marker = nav.getBoundingClientRect().bottom + 24;
      const current = targets.filter((target) => target.getBoundingClientRect().top <= marker).at(-1) || targets[0];
      activate(current);
    };
    links.forEach((link) => link.addEventListener("click", () => {
      const target = document.querySelector(link.getAttribute("href"));
      if (target) activate(target);
    }));
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });
  document.querySelectorAll("[data-credential-modal]").forEach((dialog) => {
    const openers = [...document.querySelectorAll("[data-credential-open]")];
    const image = dialog.querySelector("[data-credential-image]");
    const caption = dialog.querySelector("[data-credential-caption]");
    const position = dialog.querySelector("[data-credential-position]");
    let active = 0;
    const show = (index) => {
      active = (index + openers.length) % openers.length;
      const opener = openers[active];
      image.src = opener.dataset.src;
      image.alt = opener.dataset.caption || "Документ врача";
      caption.textContent = opener.dataset.caption || "Документ врача";
      position.textContent = `${active + 1} / ${openers.length}`;
    };
    openers.forEach((opener, index) => opener.addEventListener("click", () => {
      show(index);
      dialog.showModal();
    }));
    dialog.querySelector("[data-credential-close]").addEventListener("click", () => dialog.close());
    dialog.querySelector("[data-credential-prev]").addEventListener("click", () => show(active - 1));
    dialog.querySelector("[data-credential-next]").addEventListener("click", () => show(active + 1));
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  });
})();
