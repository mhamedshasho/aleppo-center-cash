(() => {
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");
  if (menuButton && nav) {
    menuButton.addEventListener("click", () => {
      const expanded = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!expanded));
      nav.classList.toggle("open", !expanded);
    });
    nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      nav.classList.remove("open");
    }));
  }

  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -35px 0px" });
    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (canHover && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll(".tilt-card").forEach((card) => {
      card.addEventListener("pointermove", (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        const base = card.classList.contains("dashboard-window") ? "rotateY(-7deg) rotateX(2deg) " : "";
        card.style.transform = base + "perspective(900px) rotateX(" + (-y * 3.5) + "deg) rotateY(" + (x * 4.5) + "deg) translateY(-2px)";
      });
      card.addEventListener("pointerleave", () => {
        card.style.transform = card.classList.contains("dashboard-window") ? "rotateY(-7deg) rotateX(2deg)" : "";
      });
    });
  }

  document.querySelectorAll(".magnetic").forEach((button) => {
    if (!canHover || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    button.addEventListener("pointermove", (event) => {
      const rect = button.getBoundingClientRect();
      const dx = (event.clientX - rect.left - rect.width / 2) * 0.08;
      const dy = (event.clientY - rect.top - rect.height / 2) * 0.12;
      button.style.transform = "translate(" + dx + "px," + dy + "px)";
    });
    button.addEventListener("pointerleave", () => { button.style.transform = ""; });
  });

  const year = document.getElementById("current-year");
  if (year) year.textContent = String(new Date().getFullYear());
})();