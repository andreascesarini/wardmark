const site = window.SiteTemplate;
const settings = window.SiteSettings || {};
const tracking = settings.tracking || {};
const media = settings.media || {};
const integrations = settings.integrations || {};
const pageName = document.body.dataset.page || "home";
const page = site.pages[pageName];
const swedish = document.documentElement?.lang === "sv";
const swedishCopy = window.SiteSwedishCopy || {};

let lastFocusedElement = null;

async function loadHtml(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Could not load ${path}`);
  }

  return response.text();
}

async function renderSlot(slotId, path) {
  const slot = document.getElementById(slotId);
  slot.innerHTML = await loadHtml(path);
}

function getSectionPath(sectionName) {
  const path = site.components.sections[sectionName];

  if (!path) {
    throw new Error(`Unknown section: ${sectionName}`);
  }

  const shared = ["contact-message", "final-cta"].includes(sectionName);
  return swedish && !shared ? path.replace("/_components/sections/", "/_components/sv/") : path;
}

async function loadSectionHtml(sectionName) {
  return loadHtml(getSectionPath(sectionName));
}

async function renderSections(sectionNames, options = {}) {
  const main = document.getElementById("site-main");
  const shouldClear = options.clear !== false;

  if (shouldClear) {
    main.innerHTML = "";
  }

  if (!sectionNames.length) {
    return;
  }

  const html = await Promise.all(sectionNames.map(loadSectionHtml));
  main.insertAdjacentHTML("beforeend", html.join(""));
}

function activateInsertedScripts(container) {
  const scripts = container.querySelectorAll("script");

  scripts.forEach((oldScript) => {
    const newScript = document.createElement("script");

    for (const attribute of oldScript.attributes) {
      newScript.setAttribute(attribute.name, attribute.value);
    }

    newScript.textContent = oldScript.textContent;
    oldScript.replaceWith(newScript);
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[character];
  });
}

function renderEmbedPlaceholder(message) {
  return `
    <div class="integration-placeholder">
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function getSettingValue(value) {
  return typeof value === "string" ? value.trim() : "";
}

function getWebsiteUrl() {
  return getSettingValue(settings.business?.websiteUrl).replace(/\/+$/, "");
}

function getSettingByPath(path) {
  return path.split(".").reduce((current, key) => {
    return current && Object.prototype.hasOwnProperty.call(current, key) ? current[key] : "";
  }, settings);
}

function renderSettings() {
  const settingSlots = document.querySelectorAll("[data-setting]");

  settingSlots.forEach((slot) => {
    slot.textContent = getSettingByPath(slot.dataset.setting);
  });
}

function getSettingHref(value, type) {
  const settingValue = getSettingValue(value);

  if (!settingValue) {
    return "";
  }

  if (type === "tel") {
    return `tel:${settingValue.replace(/[^\d+]/g, "")}`;
  }

  if (type === "email") {
    return `mailto:${settingValue}`;
  }

  return settingValue;
}

function renderSettingHrefs() {
  const linkSlots = document.querySelectorAll("[data-setting-href]");

  linkSlots.forEach((slot) => {
    const value = getSettingByPath(slot.dataset.settingHref);
    const href = getSettingHref(value, slot.dataset.settingHrefType);

    if (slot.hasAttribute("data-hide-if-empty")) {
      slot.hidden = !href;
    }
    if (!href) {
      slot.removeAttribute("href");
      return;
    }

    slot.href = href;
  });
}

function renderSocialLinks() {
  const socialLinks = document.querySelectorAll("[data-social]");

  socialLinks.forEach((link) => {
    const url = getSettingValue(settings.socials?.[link.dataset.social]);

    if (!url) {
      link.remove();
      return;
    }

    link.href = url;
  });

  document.querySelectorAll(".social-links").forEach((nav) => {
    if (!nav.querySelector("a")) {
      nav.remove();
    }
  });
}

function renderDynamicSettings() {
  renderSettings();
  renderSettingHrefs();
  renderSocialLinks();
  renderLanguage();
}

function renderLanguage() {
  if (swedish) {
    document.querySelectorAll("[data-copy]").forEach((element) => {
      element.textContent = swedishCopy[element.dataset.copy];
    });
    document.querySelectorAll("[data-copy-label]").forEach((element) => {
      element.setAttribute("aria-label", swedishCopy[element.dataset.copyLabel]);
    });

    const swedishPaths = new Map(Object.entries(site.swedishPaths).map(([key, path]) => [
      site.pages[key].seo.canonicalPath, path
    ]));
    document.querySelectorAll('a[href^="/"]:not([data-language-switch])').forEach((link) => {
      const path = swedishPaths.get(link.pathname);
      if (path && link.origin === window.location.origin) {
        link.href = path + link.search + link.hash;
      }
    });
  }

  const alternateLanguage = swedish ? "en" : "sv";
  const alternatePath = swedish ? page.seo.canonicalPath || "/" : site.swedishPaths[pageName] || "/sv/";
  document.querySelectorAll("[data-language-switch]").forEach((link) => {
    link.href = alternatePath;
    link.lang = alternateLanguage;
    link.hreflang = alternateLanguage;
    link.textContent = swedish ? "English" : "Svenska";
    link.hidden = false;
  });
}

function escapeCssUrl(value) {
  return String(value ?? "").replace(/["\\\n\r]/g, "\\$&");
}

function getImageSource(image) {
  return typeof image === "string" ? image : image?.src;
}

function getCurrentHeroImage() {
  return (media.heroImages || {})[pageName];
}

function preloadCurrentHeroImage() {
  const imageSrc = getImageSource(getCurrentHeroImage());

  if (!imageSrc) {
    return;
  }

  const alreadyPreloaded = Array.from(document.head.querySelectorAll('link[rel="preload"][as="image"]')).some((link) => {
    return link.href === new URL(imageSrc, window.location.href).href;
  });

  if (alreadyPreloaded) {
    return;
  }

  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.href = imageSrc;
  link.setAttribute("fetchpriority", "high");
  document.head.append(link);
}

function renderHeroImages() {
  const heroImages = media.heroImages || {};
  const heroSlots = document.querySelectorAll("[data-hero-image-slot]");

  heroSlots.forEach((hero) => {
    const image = heroImages[hero.dataset.heroImageSlot];
    const imageSrc = getImageSource(image);

    if (!imageSrc) {
      return;
    }

    hero.style.setProperty("--hero-image", `url("${escapeCssUrl(imageSrc)}")`);
    hero.classList.add("hero-with-image");

    if (image?.position) {
      hero.style.setProperty("--hero-image-position", image.position);
    }

    if (image?.overlay) {
      hero.style.setProperty("--hero-overlay", image.overlay);
    }

    let imageElement = hero.querySelector(".hero-background-image");

    if (!imageElement) {
      const viewport = document.createElement("div");
      viewport.className = "hero-artwork-viewport";
      viewport.setAttribute("aria-hidden", "true");
      const layer = document.createElement("div");
      layer.className = "hero-artwork-layer";
      imageElement = document.createElement("img");
      imageElement.className = "hero-background-image";
      layer.append(imageElement);
      viewport.append(layer);
      hero.prepend(viewport);

      // Preserve the existing image composition in a viewport-fixed frame.
      // Only layout changes need measurements; scrolling is handled by CSS.
      const positionArtwork = () => {
        const bounds = hero.getBoundingClientRect();
        hero.style.setProperty("--hero-document-top", `${bounds.top + window.scrollY}px`);
        hero.style.setProperty("--hero-document-left", `${bounds.left + window.scrollX}px`);
        hero.style.setProperty("--hero-frame-width", `${bounds.width}px`);
        hero.style.setProperty("--hero-frame-height", `${bounds.height}px`);
        hero.classList.add("hero-fixed-artwork");
      };
      const observer = new ResizeObserver(positionArtwork);
      observer.observe(hero);
      const header = document.getElementById("site-header");
      if (header) observer.observe(header);
      positionArtwork();
    }

    imageElement.src = imageSrc;
    imageElement.alt = typeof image === "string" ? "" : image.alt || "";
    imageElement.decoding = "async";
    imageElement.loading = image.loading || "lazy";

    if (image.fetchPriority) {
      imageElement.fetchPriority = image.fetchPriority;
    }
  });
}

function loadScript(src) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.append(script);
}

function renderGoogleAnalytics(measurementId) {
  if (!measurementId) {
    return;
  }

  loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`);

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() {
    window.dataLayer.push(arguments);
  };

  window.gtag("js", new Date());
  window.gtag("config", measurementId);
}

function renderMetaPixel(pixelId) {
  if (!pixelId) {
    return;
  }

  if (!window.fbq) {
    const fbq = function fbq() {
      if (fbq.callMethod) {
        fbq.callMethod.apply(fbq, arguments);
        return;
      }

      fbq.queue.push(arguments);
    };

    window.fbq = fbq;
    window._fbq = window._fbq || fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];

    loadScript("https://connect.facebook.net/en_US/fbevents.js");
  }

  window.fbq("init", pixelId);
  window.fbq("track", "PageView");
}

function renderTracking() {
  renderGoogleAnalytics(getSettingValue(tracking.googleAnalyticsId));
  renderMetaPixel(getSettingValue(tracking.metaPixelId));
}

function upsertMeta(name, content) {
  if (!content) {
    return;
  }

  let tag = document.head.querySelector(`meta[name="${name}"]`);

  if (!tag) {
    tag = document.createElement("meta");
    tag.name = name;
    document.head.append(tag);
  }

  tag.content = content;
}

function absolutePageUrl(path) {
  return new URL(path, getWebsiteUrl() || window.location.origin).href;
}

function upsertCanonical(path) {
  if (!path) {
    return;
  }

  let tag = document.head.querySelector('link[rel="canonical"]');

  if (!tag) {
    tag = document.createElement("link");
    tag.rel = "canonical";
    document.head.append(tag);
  }

  tag.href = absolutePageUrl(path);
}

function renderSeo() {
  const seo = page.seo || {};
  const swedishPath = site.swedishPaths[pageName];

  if (!swedish) {
    document.title = seo.metaTitle || page.title;
    upsertMeta("description", seo.metaDescription);
  }
  upsertMeta("robots", seo.robots);
  upsertCanonical(swedish ? swedishPath : seo.canonicalPath);

  if (seo.canonicalPath && swedishPath && !seo.robots?.includes("noindex")) {
    for (const [language, path] of Object.entries({ en: seo.canonicalPath, sv: swedishPath })) {
      const alternate = document.createElement("link");
      alternate.rel = "alternate";
      alternate.hreflang = language;
      alternate.href = absolutePageUrl(path);
      document.head.append(alternate);
    }
  }
}

function renderScheduleModal() {
  const modalRoot = document.createElement("div");
  modalRoot.id = "site-modals";
  document.body.append(modalRoot);

  modalRoot.innerHTML = `
    <div class="schedule-modal" id="schedule-modal" hidden>
      <div class="lead-modal-backdrop" data-schedule-modal-close></div>
      <div class="lead-modal-panel schedule-modal-panel" role="dialog" aria-modal="true" aria-labelledby="schedule-modal-title">
        <button class="lead-modal-close" type="button" data-schedule-modal-close aria-label="Close schedule" data-copy-label="closeSchedule">x</button>
        <p class="section-eyebrow" data-copy="schedule">Schedule</p>
        <h2 id="schedule-modal-title" data-copy="chooseTime">Choose a time that <span class="text-accent">fits your week.</span></h2>
        <div class="calendar-placeholder" data-schedule-integration="scheduler"></div>
        <p class="schedule-subtext" data-copy="scheduleHelp">Use this area for a booking calendar, consultation scheduler, or intake flow.</p>
      </div>
    </div>
  `;

}

function setContactFormStatus(form, message, type) {
  const status = form.querySelector("[data-native-contact-status]");

  if (!status) {
    return;
  }

  status.textContent = message;
  status.hidden = false;
  status.dataset.status = type;
}

async function submitNativeContactForm(form) {
  const submitButton = form.querySelector("[data-native-contact-submit]");
  const originalLabel = submitButton?.textContent;

  if (submitButton?.disabled || !form.reportValidity()) {
    return;
  }

  const fields = new FormData(form);
  const callRequest = fields.get("intent") === "intro-call";
  const language = swedish ? "sv" : "en";
  const errorMessage = callRequest
    ? (swedish ? swedishCopy.callError : "Your call request could not be sent. Please try again.")
    : (swedish ? swedishCopy.formError : "Sorry, your message could not be sent. Please try again.");

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = swedish ? swedishCopy.formSending : "Sending...";
  }

  setContactFormStatus(form, "", "pending");

  try {
    const response = await fetch(form.action, {
      method: "POST",
      body: fields,
      headers: {
        Accept: "application/json",
        "Accept-Language": language
      }
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.ok !== true) {
      const useServerMessage = response.headers.get("Content-Language") === language || (!swedish && !callRequest);
      setContactFormStatus(form, (useServerMessage && data.message) || errorMessage, "error");
      return;
    }

    form.reset();
    const confirmation = callRequest
      ? (swedish ? swedishCopy.callSuccess : "Thanks. Andreas will email you to arrange a time.")
      : (swedish ? swedishCopy.formSuccess : "Thanks for getting in touch. Andreas will follow up by email.");
    setContactFormStatus(form, confirmation, "success");
  } catch {
    setContactFormStatus(form, errorMessage, "error");
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = originalLabel;
    }
  }
}

function bindContactForm() {
  document.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-native-contact-form]");
    if (form) {
      event.preventDefault();
      submitNativeContactForm(form);
    }
  });
}

async function renderWidgets() {
  const widgets = site.components.widgets || {};
  const widgetEntries = Object.entries(widgets).filter(([, widget]) => {
    return widget.pages?.includes(pageName);
  });

  if (!widgetEntries.length) {
    return;
  }

  const widgetRoot = document.createElement("div");
  widgetRoot.id = "site-widgets";
  document.body.append(widgetRoot);

  for (const [widgetName, widget] of widgetEntries) {
    const integrationName = widget.integration;

    if (!integrationName) {
      throw new Error(`Unknown widget integration: ${widgetName}`);
    }

    widgetRoot.insertAdjacentHTML("beforeend", getIntegrationHtml(integrationName));
  }

  activateInsertedScripts(widgetRoot);
}

function getIntegrationHtml(integrationName) {
  const integration = integrations[integrationName];

  if (!integration) {
    throw new Error(`Unknown integration: ${integrationName}`);
  }

  const html = integration.html || "";

  if (getSettingValue(html)) {
    return html;
  }

  if (swedish && (integrationName === "scheduler" || integrationName === "schedulerBooking")) {
    return renderEmbedPlaceholder(swedishCopy.calendarUnavailable);
  }

  if (integrationName === "map") {
    const mapHtml = getAddressMapEmbedHtml(integration);

    if (mapHtml) {
      return mapHtml;
    }
  }

  const provider = integration.provider || "Integration";
  const placeholder = integration.placeholder || `${provider} widget embed goes here.`;

  return renderEmbedPlaceholder(placeholder);
}

function getAddressMapEmbedHtml(integration) {
  if (integration.autoFromAddress === false) {
    return "";
  }

  const address = getSettingValue(settings.business?.address);

  if (!address) {
    return "";
  }

  const query = encodeURIComponent(address);
  const title = `Map location for ${getSettingValue(settings.business?.name) || "business address"}`;

  return `
    <iframe
      title="${escapeHtml(title)}"
      src="https://www.google.com/maps?q=${query}&output=embed"
      loading="lazy"
      referrerpolicy="no-referrer-when-downgrade"
      allowfullscreen>
    </iframe>
  `;
}

function renderIntegrationSlot(slot, integrationName) {
  slot.innerHTML = getIntegrationHtml(integrationName);
  activateInsertedScripts(slot);
}

function renderIntegrations() {
  const integrationSlots = document.querySelectorAll("[data-integration]");

  integrationSlots.forEach((slot) => {
    renderIntegrationSlot(slot, slot.dataset.integration);
  });
}

function renderScheduleModalIntegration() {
  const slot = document.querySelector("#schedule-modal [data-schedule-integration]");

  if (!slot || slot.dataset.integrationRendered === "true") {
    return;
  }

  renderIntegrationSlot(slot, slot.dataset.scheduleIntegration);
  slot.dataset.integrationRendered = "true";
}

function renderEnquiryForm(formHtml) {
  const inlineForm = document.querySelector("[data-enquiry-form-slot]");
  if (inlineForm) {
    inlineForm.innerHTML = formHtml
      || '<p data-copy="formUnavailable">The form could not load. Reload the page to try again.</p>';
  }
}

function renderIntroCallDialog(contentHtml) {
  if (!contentHtml) return;

  const dialog = document.createElement("dialog");
  if (typeof dialog.showModal !== "function") return;

  dialog.id = "intro-call";
  dialog.className = "intro-call-dialog";
  dialog.setAttribute("aria-labelledby", "intro-call-title");
  dialog.innerHTML = `
    <div class="intro-call-panel">
      <header class="intro-call-header">
        <h2 id="intro-call-title" data-copy="bookIntro">Book an intro call</h2>
        <button class="intro-call-close" type="button" data-copy-label="closeIntro" aria-label="Close booking" autofocus>&times;</button>
      </header>
      <div class="intro-call-body">${contentHtml}</div>
    </div>
  `;
  document.getElementById("site-modals").append(dialog);
  bindIntroCallDialog(dialog);
}

function loadForm(path) {
  return loadHtml(path).catch((error) => {
    console.error(error);
    return "";
  });
}

function bindIntroCallDialog(dialog) {
  document.querySelectorAll("[data-intro-call]").forEach((link) => {
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("aria-controls", dialog.id);
  });

  let opener;
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-intro-call]");
    if (!trigger || event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    event.preventDefault();
    if (dialog.open) return;

    opener = trigger;
    dialog.showModal();
    document.body.classList.add("intro-call-open");
  });

  dialog.querySelector(".intro-call-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    document.body.classList.remove("intro-call-open");
    opener?.focus({ preventScroll: true });
  });
}

function openScheduleModal() {
  const modal = document.getElementById("schedule-modal");

  if (!modal) {
    return;
  }

  renderScheduleModalIntegration();
  lastFocusedElement = document.activeElement;
  modal.hidden = false;
  document.body.classList.add("modal-open");

  const closeButton = modal.querySelector("[data-schedule-modal-close]");
  closeButton?.focus();
}

function closeScheduleModal() {
  const modal = document.getElementById("schedule-modal");

  if (!modal || modal.hidden) {
    return;
  }

  modal.hidden = true;
  document.body.classList.remove("modal-open");
  lastFocusedElement?.focus();
}

function bindScheduleModal() {
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-schedule-modal]")) {
      event.preventDefault();
      openScheduleModal();
      return;
    }

    if (event.target.closest("[data-schedule-modal-close]")) {
      closeScheduleModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeScheduleModal();
    }
  });
}

function bindMobileNav() {
  const nav = document.querySelector(".nav");
  const toggle = nav?.querySelector(".nav-toggle");
  const links = nav?.querySelector(".nav-links");

  if (!nav || !toggle || !links) {
    return;
  }

  const dropdown = nav.querySelector(".nav-dropdown");
  const hoverNavigation = window.matchMedia("(min-width: 901px) and (hover: hover) and (pointer: fine)");
  let dropdownCloseTimer;
  let openedByHover = false;
  const closeDropdown = () => {
    window.clearTimeout(dropdownCloseTimer);
    openedByHover = false;
    if (dropdown) dropdown.open = false;
  };

  dropdown?.addEventListener("pointerenter", (event) => {
    if (!hoverNavigation.matches || event.pointerType === "touch") return;
    window.clearTimeout(dropdownCloseTimer);
    if (!dropdown.open) {
      openedByHover = true;
      dropdown.open = true;
    }
  });

  dropdown?.addEventListener("pointerleave", (event) => {
    if (!hoverNavigation.matches || event.pointerType === "touch") return;
    dropdownCloseTimer = window.setTimeout(() => {
      if (!dropdown.matches(":hover") && !dropdown.contains(document.activeElement)) {
        closeDropdown();
      }
    }, 180);
  });

  dropdown?.querySelector("summary").addEventListener("click", (event) => {
    // A pointer click following hover should keep the newly opened menu available.
    if (hoverNavigation.matches && event.detail > 0 && openedByHover && dropdown.open) {
      event.preventDefault();
    }
    openedByHover = false;
  });

  hoverNavigation.addEventListener("change", closeDropdown);

  const currentPath = window.location.pathname.replace(/\/$/, "") || "/";
  links.querySelectorAll("a").forEach((link) => {
    if ((link.pathname.replace(/\/$/, "") || "/") === currentPath) {
      link.setAttribute("aria-current", "page");
    }
  });

  const setOpen = (isOpen) => {
    nav.classList.toggle("nav-open", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
    const label = swedish
      ? (isOpen ? swedishCopy.closeNavigation : swedishCopy.openNavigation)
      : (isOpen ? "Close navigation" : "Open navigation");
    toggle.setAttribute("aria-label", label);

    if (!isOpen) {
      closeDropdown();
    }
  };

  setOpen(false);
  toggle.addEventListener("click", () => {
    setOpen(!nav.classList.contains("nav-open"));
  });

  links.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      setOpen(false);
    }
  });

  document.addEventListener("click", (event) => {
    if (!nav.contains(event.target)) {
      setOpen(false);
    } else if (dropdown && !dropdown.contains(event.target)) {
      closeDropdown();
    }
  });

  dropdown?.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !dropdown.contains(event.relatedTarget)) {
      closeDropdown();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (dropdown?.open) {
        closeDropdown();
        dropdown.querySelector("summary").focus();
      } else if (nav.classList.contains("nav-open")) {
        setOpen(false);
        toggle.focus();
      }
    }
  });
}

function scrollToHashTarget() {
  const hash = window.location.hash.slice(1);

  if (!hash) {
    return;
  }

  const scroll = () => {
    document.getElementById(decodeURIComponent(hash))?.scrollIntoView();
  };

  requestAnimationFrame(scroll);
  window.setTimeout(scroll, 120);
}

async function renderPage() {
  if (!page) {
    throw new Error(`Unknown page: ${pageName}`);
  }

  preloadCurrentHeroImage();
  renderSeo();

  const headerPromise = loadHtml(site.components.headers[page.header]);
  const footerPromise = loadHtml(site.components.footers[page.footer]);
  const enquiryPromise = pageName === "contact" ? loadForm("/_components/forms/enquiry.html") : Promise.resolve("");
  const introCallPromise = getSettingValue(settings.booking?.url)
    ? Promise.resolve(`
        <p class="intro-call-description" data-copy="chooseBookingDescription">Choose an available time to meet with Andreas.</p>
        <a class="button" data-setting-href="booking.url" data-copy="chooseBookingTime">Choose a time</a>
      `)
    : loadForm("/_components/forms/intro-call.html");
  const sectionNames = Array.isArray(page.sections) ? page.sections : [];
  const [firstSectionName, ...remainingSections] = sectionNames;
  const firstSectionPromise = firstSectionName ? loadSectionHtml(firstSectionName) : Promise.resolve("");
  const testimonialsPromise = pageName === "home"
    ? loadHtml("/_components/sections/home/testimonials.html")
    : Promise.resolve("");

  document.getElementById("site-header").innerHTML = await headerPromise;
  renderDynamicSettings();
  bindMobileNav();
  renderScheduleModal();
  bindScheduleModal();
  bindContactForm();

  if (firstSectionName) {
    const main = document.getElementById("site-main");
    main.innerHTML = await firstSectionPromise;
    renderHeroImages();
    renderDynamicSettings();
  } else {
    renderHeroImages();
  }

  await renderSections([...remainingSections, "final-cta"], { clear: false });
  const testimonialSlot = document.querySelector("[data-include-testimonials]");
  if (testimonialSlot) {
    testimonialSlot.innerHTML = await testimonialsPromise;
  }
  document.getElementById("site-footer").innerHTML = await footerPromise;
  renderEnquiryForm(await enquiryPromise);
  renderIntroCallDialog(await introCallPromise);
  renderDynamicSettings();
  renderIntegrations();
  await renderWidgets();
  renderTracking();
  scrollToHashTarget();
}

renderPage().catch((error) => {
  const message = swedish ? "Sidan kunde inte laddas" : "Template error";
  document.body.innerHTML = `<main class="error"><h1>${message}</h1><p>${escapeHtml(error.message)}</p></main>`;
});
