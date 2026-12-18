(function () {
  "use strict";

  var THEME_KEY = "mn_theme_v2";
  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lenis = null;

  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------------- Toast ---------------- */
  var toastEl = null;
  var toastTimer = null;

  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "site-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toastEl) toastEl.classList.remove("show");
    }, 2200);
  }

  /* ---------------- Theme Toggle + Circular View Transition ---------------- */
  function currentTheme() {
    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function applyTheme(theme) {
    if (theme === "dark") {
      root.setAttribute("data-theme", "dark");
    } else {
      root.removeAttribute("data-theme");
    }
    var meta = document.getElementById("metaThemeColor");
    if (meta) meta.setAttribute("content", theme === "dark" ? "#121312" : "#fafaf8");
    var btn = document.getElementById("themeToggle");
    if (btn) btn.setAttribute("aria-pressed", String(theme === "dark"));
  }

  function toggleTheme(origin) {
    var next = currentTheme() === "dark" ? "light" : "dark";
    store.set(THEME_KEY, next);

    if (!document.startViewTransition || reduceMotion) {
      applyTheme(next);
      return;
    }

    if (!origin) {
      var btn = document.getElementById("themeToggle");
      var r = btn ? btn.getBoundingClientRect() : null;
      origin = r && r.width
        ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        : { x: window.innerWidth / 2, y: 32 };
    }

    var x = origin.x;
    var y = origin.y;
    var radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    root.classList.add("theme-vt");
    var vt = document.startViewTransition(function () {
      applyTheme(next);
    });

    vt.ready.then(function () {
      root.animate(
        { clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + radius + "px at " + x + "px " + y + "px)"] },
        { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(function () {});

    vt.finished.finally(function () {
      root.classList.remove("theme-vt");
    });
  }

  function initTheme() {
    var btn = document.getElementById("themeToggle");
    if (!btn) return;
    applyTheme(currentTheme());
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function (event) {
      if (!store.get(THEME_KEY)) applyTheme(event.matches ? "dark" : "light");
    });
    btn.addEventListener("click", function (e) {
      var pt = (e.clientX || e.clientY) ? { x: e.clientX, y: e.clientY } : undefined;
      toggleTheme(pt);
    });
  }

  // Keep case studies addressable by their original fragments, even on reload.
  function selectCase(id) {
    var article = document.getElementById(id);
    if (!article || !article.matches(".dossier-article")) return;
    document.querySelectorAll(".dossier-article").forEach(function (item) {
      item.hidden = item !== article;
    });
    document.querySelectorAll("[data-dossier-tab]").forEach(function (tab) {
      if (tab.dataset.dossierTab === id) tab.setAttribute("aria-current", "true");
      else tab.removeAttribute("aria-current");
    });
    if (lenis) lenis.resize();
    return article.closest(".dossiers-band");
  }

  function initCases() {
    function restore() {
      var section = selectCase(location.hash.slice(1));
      if (section) section.scrollIntoView({ behavior: "instant" });
    }
    selectCase(document.querySelector(".dossier-article").id);
    restore();
    window.addEventListener("hashchange", restore);
  }

  function scrollToElement(el) {
    if (lenis) lenis.scrollTo(el);
    else el.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth" });
  }

  function initSmoothScroll() {
    if (!reduceMotion && window.matchMedia("(pointer: fine)").matches && typeof window.Lenis === "function") {
      lenis = new window.Lenis({ autoRaf: true, lerp: 0.095, smoothWheel: true });
    }

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!link) return;
      var id = link.getAttribute("href").slice(1);
      if (!id || id === "main") return;
      var target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      var section = selectCase(id);
      if (!link.matches("[data-dossier-tab]")) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
      if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
      scrollToElement(section || target);
    });
  }

  /* ---------------- Portrait Desktop Pointer Parallax ---------------- */
  function initPortraitParallax() {
    var col = document.querySelector("[data-parallax]");
    var hero = document.querySelector(".hero");
    if (!col || !hero || reduceMotion) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    var raf = 0;
    hero.addEventListener("pointermove", function (e) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        var r = hero.getBoundingClientRect();
        col.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
        col.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
      });
    });

    hero.addEventListener("pointerleave", function () {
      cancelAnimationFrame(raf);
      col.style.setProperty("--px", "0");
      col.style.setProperty("--py", "0");
    });
  }

  /* ---------------- Scroll Reveal (IntersectionObserver) ---------------- */
  function initScrollReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll(".rv-item"));
    if (!items.length || reduceMotion || !("IntersectionObserver" in window)) return;

    var observer = new IntersectionObserver(function (entries) {
      var batch = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.style.setProperty("--rv-d", Math.min(batch++, 5) * 60 + "ms");
        el.classList.add("rv-in");
        observer.unobserve(el);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.04 });

    items.forEach(function (el) {
      el.classList.add("rv");
      observer.observe(el);
    });

    window.addEventListener("beforeprint", function () {
      items.forEach(function (el) { el.classList.add("rv-in"); });
    });
  }

  /* ---------------- Mobile Navigation Drawer ---------------- */
  function initMobileNav() {
    var toggle = document.getElementById("menuToggle");
    var nav = document.getElementById("navLinks");
    if (!toggle || !nav) return;

    function close() {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }

    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
      if (open) nav.querySelector("a").focus();
    });

    nav.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", close); });

    document.addEventListener("click", function (e) {
      if (nav.classList.contains("open") && !nav.contains(e.target) && !toggle.contains(e.target)) close();
    });

    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) { close(); toggle.focus(); }
    });
  }

  /* Highlight the current section in the main navigation. */
  function initScrollSpy() {
    if (!("IntersectionObserver" in window)) return;

    var links = document.querySelectorAll("[data-spy]");
    var visible = new Set();
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      var current = Array.from(visible).pop();
      links.forEach(function (link) {
        var active = current && link.dataset.spy === (current.id || "work");
        link.classList.toggle("active", !!active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }, { rootMargin: "-18% 0px -55% 0px" });
    links.forEach(function (link) { observer.observe(document.getElementById(link.dataset.spy)); });
    observer.observe(document.querySelector(".dossiers-band"));
  }

  /* ---------------- Exhibition Project Category Filters ---------------- */
  function initProjectFilters() {
    var buttons = Array.prototype.slice.call(document.querySelectorAll(".filter-btn"));
    var cells = Array.prototype.slice.call(document.querySelectorAll(".project-cell"));
    var grid = document.getElementById("projectGrid");
    var status = document.getElementById("filterStatus");
    if (!buttons.length || !cells.length || !grid) return;

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var filter = btn.getAttribute("data-filter") || "all";
        buttons.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });

        var shown = 0;
        cells.forEach(function (cell) {
          var cats = (cell.getAttribute("data-category") || "").split(/\s+/);
          var match = filter === "all" || cats.indexOf(filter) !== -1;
          cell.hidden = !match;
          if (match) shown++;
          cell.classList.remove("rv", "is-entering");
        });

        grid.setAttribute("data-visible-count", String(shown));
        if (status) status.textContent = shown + (shown === 1 ? " project" : " projects");
        if (!reduceMotion) {
          requestAnimationFrame(function () {
            cells.forEach(function (cell) { if (!cell.hidden) cell.classList.add("is-entering"); });
          });
        }
      });
    });
  }

  /* ---------------- Specimen Plate Switchers & Lightbox ---------------- */
  function initGalleriesAndLightbox() {
    var dialog = document.getElementById("lightbox");
    var lbImg = document.getElementById("lightboxImg");
    var lbTitle = document.getElementById("lightboxTitle");
    var lbCaption = document.getElementById("lightboxCaption");
    var lbBody = document.getElementById("lightboxBody");
    var lbPrev = document.getElementById("lightboxPrev");
    var lbNext = document.getElementById("lightboxNext");
    var lbZoom = document.getElementById("lightboxZoom");
    var lbClose = document.getElementById("lightboxClose");

    var activeSlides = [];
    var activeIndex = 0;
    var activeTitle = "";

    function renderLightbox() {
      var slide = activeSlides[activeIndex];
      if (!slide || !lbImg) return;
      lbImg.src = slide.src;
      lbImg.alt = slide.alt;
      if (lbTitle) lbTitle.textContent = activeTitle;
      if (lbCaption) {
        lbCaption.textContent = slide.alt;
      }
      if (lbBody) {
        lbBody.setAttribute("data-surface", slide.surface || "light");
        lbBody.classList.remove("is-zoomed");
        lbBody.scrollTop = 0;
        lbBody.scrollLeft = 0;
      }
      if (lbZoom) {
        lbZoom.setAttribute("aria-pressed", "false");
        lbZoom.textContent = "100%";
      }
      var multi = activeSlides.length > 1;
      if (lbPrev) lbPrev.hidden = !multi;
      if (lbNext) lbNext.hidden = !multi;
    }

    function openLightbox(title, slides, startIdx) {
      if (!dialog || !slides.length) return;
      activeTitle = title;
      activeSlides = slides;
      activeIndex = startIdx || 0;
      renderLightbox();
      if (lenis) lenis.stop();
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }

    function closeLightbox() {
      if (!dialog) return;
      if (typeof dialog.close === "function" && dialog.open) dialog.close();
      else dialog.removeAttribute("open");
      if (lenis) lenis.start();
    }

    if (dialog) {
      dialog.addEventListener("close", function () { if (lenis) lenis.start(); });
      dialog.addEventListener("click", function (e) { if (e.target === dialog) closeLightbox(); });
    }
    if (lbClose) lbClose.addEventListener("click", closeLightbox);
    if (lbPrev) {
      lbPrev.addEventListener("click", function () {
        if (activeSlides.length < 2) return;
        activeIndex = (activeIndex - 1 + activeSlides.length) % activeSlides.length;
        renderLightbox();
      });
    }
    if (lbNext) {
      lbNext.addEventListener("click", function () {
        if (activeSlides.length < 2) return;
        activeIndex = (activeIndex + 1) % activeSlides.length;
        renderLightbox();
      });
    }
    if (lbZoom && lbBody) {
      lbZoom.addEventListener("click", function () {
        var zoomed = lbBody.classList.toggle("is-zoomed");
        lbZoom.setAttribute("aria-pressed", String(zoomed));
        lbZoom.textContent = zoomed ? "Fit" : "100%";
      });
    }

    window.addEventListener("keydown", function (e) {
      if (!dialog || !dialog.open) return;
      if (e.key === "ArrowLeft" && lbPrev && !lbPrev.hidden) { e.preventDefault(); lbPrev.click(); }
      else if (e.key === "ArrowRight" && lbNext && !lbNext.hidden) { e.preventDefault(); lbNext.click(); }
    });

    document.querySelectorAll("[data-gallery]").forEach(function (gallery) {
      var article = gallery.closest(".dossier-article");
      var title = article ? (article.getAttribute("data-dossier-title") || "") : "";
      var frame = gallery.querySelector(".specimen-frame");
      var mainImg = gallery.querySelector("[data-stage-img]");
      var captionEl = gallery.querySelector("[data-stage-caption]");
      var tabs = Array.prototype.slice.call(gallery.querySelectorAll(".plate-tab"));
      var currentIdx = 0;

      var slides = tabs.length
        ? tabs.map(function (t) {
            return {
              src: t.getAttribute("data-src"),
              alt: t.getAttribute("data-alt") || "",
              surface: t.getAttribute("data-surface") || "light"
            };
          })
        : [{
            src: mainImg ? mainImg.getAttribute("src") : "",
            alt: mainImg ? mainImg.getAttribute("alt") : "",
            surface: frame ? (frame.getAttribute("data-surface") || "light") : "light"
          }];

      tabs.forEach(function (tab, idx) {
        tab.addEventListener("click", function () {
          currentIdx = idx;
          tabs.forEach(function (t, i) { t.setAttribute("aria-pressed", String(i === idx)); });
          var s = slides[idx];
          if (frame) frame.setAttribute("data-surface", s.surface);
          if (captionEl) captionEl.textContent = s.alt;
          if (mainImg) {
            if (!reduceMotion) {
              mainImg.style.opacity = "0";
              setTimeout(function () {
                mainImg.src = s.src;
                mainImg.alt = s.alt;
                mainImg.style.opacity = "1";
              }, 110);
            } else {
              mainImg.src = s.src;
              mainImg.alt = s.alt;
            }
          }
        });
      });

      gallery.querySelectorAll("[data-open-lightbox]").forEach(function (trigger) {
        trigger.addEventListener("click", function () { openLightbox(title, slides, currentIdx); });
        if (trigger.getAttribute("role") === "button") {
          trigger.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(title, slides, currentIdx); }
          });
        }
      });
    });
  }

  /* ---------------- Copy Email / Phone ---------------- */
  function initCopyButtons() {
    document.querySelectorAll("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var value = btn.getAttribute("data-copy") || "";
        if (!value) return;
        var done = function () {
          btn.classList.add("copied");
          var useEl = btn.querySelector("use");
          if (useEl) useEl.setAttribute("href", "#ph-check");
          showToast("Copied " + value);
          setTimeout(function () {
            btn.classList.remove("copied");
            if (useEl) useEl.setAttribute("href", "#ph-copy");
          }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(value).then(done).catch(function () { showToast(value); });
        } else {
          var ta = document.createElement("textarea");
          ta.value = value;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand("copy"); done(); } catch (e) { showToast(value); }
          document.body.removeChild(ta);
        }
      });
    });
  }

  /* ---------------- Keyboard Shortcuts (j, k, d, g, G) ---------------- */
  function initKeyboardNav() {
    var sections = Array.prototype.slice.call(document.querySelectorAll("main section[id]"));
    if (!sections.length) return;

    function currentIdx() {
      var probe = window.scrollY + window.innerHeight * 0.28;
      var idx = 0;
      sections.forEach(function (sec, i) {
        if (sec.getBoundingClientRect().top + window.scrollY <= probe) idx = i;
      });
      return idx;
    }

    window.addEventListener("keydown", function (e) {
      var target = e.target;
      if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var dialog = document.getElementById("lightbox");
      if (dialog && dialog.open) return;

      if (e.key === "d") { e.preventDefault(); toggleTheme(); }
      else if (e.key === "j") { e.preventDefault(); var n = Math.min(sections.length - 1, currentIdx() + 1); scrollToElement(sections[n]); }
      else if (e.key === "k") { e.preventDefault(); var p = Math.max(0, currentIdx() - 1); scrollToElement(sections[p]); }
      else if (e.key === "g") { e.preventDefault(); scrollToElement(sections[0]); }
      else if (e.key === "G") { e.preventDefault(); scrollToElement(sections[sections.length - 1]); }
    });
  }

  /* ---------------- Boot ---------------- */
  function boot() {
    var yearEl = document.getElementById("year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    initTheme();
    initSmoothScroll();
    initCases();
    initPortraitParallax();
    initScrollReveal();
    initMobileNav();
    initScrollSpy();
    initProjectFilters();
    initGalleriesAndLightbox();
    initCopyButtons();
    initKeyboardNav();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
