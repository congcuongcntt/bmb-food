import {
  RESTAURANT_INFO,
  MENU_CATEGORIES,
  BANH_MI_ITEMS,
  BANH_MI_ADDONS,
  SMALL_SIDES_DATA,
  NOODLE_BOWLS_DATA,
  SMALL_SALADS_DATA,
  RICE_PLATES_DATA,
  CURRY_DATA,
  COFFEE_DATA,
  DRINKS_DATA,
} from "./menu-data.js";

const state = {
  searchQuery: "",
  activeFilter: "all",
};

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/* ---------- Live Phoenix Hours ---------- */
function getPhoenixNowParts() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: RESTAURANT_INFO.timezone,
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(now);

  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const dayIndex = weekdayMap[map.weekday] ?? now.getDay();
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  return { dayIndex, minutesNow: hour * 60 + minute };
}

function renderHoursAndStatus() {
  const { dayIndex, minutesNow } = getPhoenixNowParts();
  const todayHours = RESTAURANT_INFO.hours.find((h) => h.dayIndex === dayIndex);

  const pill = document.getElementById("liveStatusPill");
  const statusText = document.getElementById("liveStatusText");

  if (todayHours && todayHours.openMin !== null) {
    const isOpen = minutesNow >= todayHours.openMin && minutesNow < todayHours.closeMin;
    pill.classList.toggle("is-open", isOpen);
    pill.classList.toggle("is-closed", !isOpen);
    if (isOpen) {
      const closeLabel = todayHours.text.split("–")[1].trim();
      statusText.textContent = `Open now · Until ${closeLabel}`;
    } else if (minutesNow < todayHours.openMin) {
      statusText.textContent = "Closed · Opens 10:00 AM";
    } else {
      statusText.textContent = "Closed now";
    }
  } else {
    pill.classList.remove("is-open");
    pill.classList.add("is-closed");
    statusText.textContent = "Closed Sundays";
  }

  const hoursList = document.getElementById("footerHoursList");
  hoursList.innerHTML = RESTAURANT_INFO.hoursSummary
    .map((row) => {
      const isToday = row.days.includes(dayIndex);
      return `
        <li class="hours-row ${isToday ? "is-today" : ""}">
          <span>
            ${escapeHtml(row.label)}
            ${isToday ? '<span class="today-badge">TODAY</span>' : ""}
          </span>
          <span>${escapeHtml(row.text)}</span>
        </li>
      `;
    })
    .join("");
}

/* ---------- Category Pills & Scroll Spy ---------- */
function renderCategoryPills() {
  const nav = document.getElementById("categoryPills");
  nav.innerHTML = MENU_CATEGORIES.map(
    (cat, idx) =>
      `<a class="cat-pill ${idx === 0 ? "is-active" : ""}" href="#${cat.id}" data-cat-link="${cat.id}">${escapeHtml(cat.label)}</a>`
  ).join("");
}

function setupScrollSpy() {
  const sections = document.querySelectorAll("section[data-section]");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute("data-section");
          document.querySelectorAll(".cat-pill").forEach((el) => {
            el.classList.toggle("is-active", el.getAttribute("data-cat-link") === id);
          });
        }
      }
    },
    { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
  );
  sections.forEach((sec) => observer.observe(sec));
}

/* ---------- Filtering ---------- */
function matchesFilter(item) {
  const q = state.searchQuery.trim().toLowerCase();
  const haystack = `${item.name} ${item.viName || ""} ${item.description || ""}`.toLowerCase();
  const matchesQuery = !q || haystack.includes(q);
  if (!matchesQuery) return false;

  if (state.activeFilter === "all") return true;
  if (state.activeFilter === "signature") return item.tags?.includes("signature");
  if (state.activeFilter === "vegetarian") return item.tags?.includes("vegetarian");
  if (state.activeFilter === "under10") return typeof item.priceValue === "number" && item.priceValue < 10;
  return true;
}

function matchesSectionText(text, tags = [], priceValue = 99) {
  const q = state.searchQuery.trim().toLowerCase();
  const matchesQuery = !q || text.toLowerCase().includes(q);
  if (!matchesQuery) return false;

  if (state.activeFilter === "all") return true;
  if (state.activeFilter === "signature") return tags.includes("signature");
  if (state.activeFilter === "vegetarian") return tags.includes("vegetarian");
  if (state.activeFilter === "under10") return priceValue < 10;
  return true;
}

/* ---------- Card Renderer (Cart-Free) ---------- */
function renderDishCard(item) {
  const badgesHtml = (item.badges || [])
    .map(
      (b) =>
        `<span class="badge ${b.type === "signature" ? "badge-signature" : "badge-vegetarian"}">${escapeHtml(b.label)}</span>`
    )
    .join("");

  const indexBadge =
    typeof item.number === "number"
      ? `<span class="dish-index">#${item.number}</span>`
      : "";

  return `
    <article class="dish-card" data-dish-id="${item.id}">
      <button type="button" class="dish-photo-btn" data-open-modal="${item.id}" aria-label="View photo and details for ${escapeHtml(item.name)}">
        <img src="${item.image}" alt="${item.viName ? `${escapeHtml(item.name)} (${escapeHtml(item.viName)})` : escapeHtml(item.name)}" loading="lazy" />
        ${indexBadge}
      </button>
      <div class="dish-body">
        <div class="dish-top-row">
          <h3 class="dish-title">${escapeHtml(item.name)}</h3>
          <span class="dish-price">${escapeHtml(item.price)}</span>
        </div>
        ${item.viName ? `<p class="dish-vi">${escapeHtml(item.viName)}</p>` : ""}
        <p class="dish-desc">${escapeHtml(item.description)}</p>
        ${badgesHtml ? `<div class="dish-badges">${badgesHtml}</div>` : ""}
      </div>
    </article>
  `;
}

function renderBanhMiSection() {
  const filtered = BANH_MI_ITEMS.filter(matchesFilter);
  const section = document.getElementById("banh-mi");
  section.hidden = filtered.length === 0;

  document.getElementById("banhMiGrid").innerHTML = filtered.map(renderDishCard).join("");
  document.getElementById("banhMiAddonsList").innerHTML = BANH_MI_ADDONS.map(
    (addon) => `<span class="addon-tag">${escapeHtml(addon.name)} <strong>${escapeHtml(addon.price)}</strong></span>`
  ).join("");
  document.getElementById("banhMiAddonsWrap").hidden = filtered.length === 0;

  return filtered.length;
}

function renderSmallSidesSection() {
  const filtered = SMALL_SIDES_DATA.items.filter(matchesFilter);
  const section = document.getElementById("khai-vi");
  section.hidden = filtered.length === 0;
  document.getElementById("smallSidesGrid").innerHTML = filtered.map(renderDishCard).join("");
  return filtered.length;
}

function renderSmallSaladsSection() {
  const filtered = SMALL_SALADS_DATA.items.filter(matchesFilter);
  const section = document.getElementById("goi");
  section.hidden = filtered.length === 0;
  document.getElementById("smallSaladsGrid").innerHTML = filtered.map(renderDishCard).join("");
  return filtered.length;
}

function renderBunSection() {
  const cfg = NOODLE_BOWLS_DATA;
  const corpus = `noodle salad bowls bún ${cfg.description} ${cfg.choices.map((c) => `${c.name} ${c.viName}`).join(" ")}`;
  const visible = matchesSectionText(corpus, ["vegetarian"], cfg.priceValue);
  const section = document.getElementById("bun");
  section.hidden = !visible;
  if (!visible) return 0;

  document.getElementById("bunCard").innerHTML = `
    <div class="feature-media">
      <img src="${cfg.image}" alt="Vietnamese Noodle Salad Bowl (Bún)" loading="lazy" />
    </div>
    <div class="feature-body">
      <p class="feature-desc">${escapeHtml(cfg.description)}</p>
      <div>
        <div class="group-head">
          <h3>Served With Your Choice of 2 Items</h3>
          <span class="group-hint">Included in ${escapeHtml(cfg.price)}</span>
        </div>
        <div class="choice-grid">
          ${cfg.choices
            .map(
              (c) => `
              <div class="choice-item">
                <span class="choice-en">${escapeHtml(c.name)}</span>
                <span class="choice-vi">${escapeHtml(c.viName)}</span>
              </div>
            `
            )
            .join("")}
        </div>
      </div>
      <div>
        <div class="group-head">
          <h3>Add-Ons</h3>
          <span class="group-hint">Optional extras</span>
        </div>
        <div class="inline-addons">
          ${cfg.addons
            .map((a) => `<span class="addon-tag">${escapeHtml(a.name)} <strong>${escapeHtml(a.price)}</strong></span>`)
            .join("")}
        </div>
      </div>
    </div>
  `;
  return 1;
}

function renderRiceSection() {
  const cfg = RICE_PLATES_DATA;
  const corpus = `rice plates cơm dĩa ${cfg.description} ${cfg.choices.map((c) => `${c.name} ${c.viName}`).join(" ")}`;
  const visible = matchesSectionText(corpus, ["vegetarian"], cfg.priceValue);
  const section = document.getElementById("com-dia");
  section.hidden = !visible;
  if (!visible) return 0;

  document.getElementById("riceCard").innerHTML = `
    <div class="feature-media">
      <img src="${cfg.image}" alt="Vietnamese Rice Plate (Cơm Dĩa)" loading="lazy" />
    </div>
    <div class="feature-body">
      <p class="feature-desc">${escapeHtml(cfg.description)}</p>
      <p class="feature-note">${escapeHtml(cfg.cookNote)}</p>
      <div>
        <div class="group-head">
          <h3>Served With Your Choice of 1 Item</h3>
          <span class="group-hint">Included in ${escapeHtml(cfg.price)}</span>
        </div>
        <div class="choice-grid">
          ${cfg.choices
            .map(
              (c) => `
              <div class="choice-item">
                <span class="choice-en">${escapeHtml(c.name)}</span>
                <span class="choice-vi">${escapeHtml(c.viName)}</span>
              </div>
            `
            )
            .join("")}
        </div>
      </div>
      <div>
        <div class="group-head">
          <h3>Add-Ons</h3>
          <span class="group-hint">Optional extras</span>
        </div>
        <div class="inline-addons">
          ${cfg.addons
            .map((a) => `<span class="addon-tag">${escapeHtml(a.name)} <strong>${escapeHtml(a.price)}</strong></span>`)
            .join("")}
        </div>
      </div>
    </div>
  `;
  return 1;
}

function renderCurrySection() {
  const cfg = CURRY_DATA;
  const corpus = `curry special cà ri ${cfg.description} chicken tofu rice baguette`;
  const visible = matchesSectionText(corpus, ["vegetarian"], cfg.priceValue);
  const section = document.getElementById("ca-ri");
  section.hidden = !visible;
  if (!visible) return 0;

  document.getElementById("curryCard").innerHTML = `
    <div class="feature-media">
      <img src="${cfg.image}" alt="Vietnamese Curry Special (Cà Ri)" loading="lazy" />
    </div>
    <div class="feature-body">
      <p class="feature-desc">${escapeHtml(cfg.description)}</p>
      <div class="curry-pair-grid">
        <div class="curry-pair-box">
          <h3>1. Choose Protein</h3>
          <div class="curry-pair-list">
            ${cfg.proteins
              .map(
                (p) => `
                <div class="choice-item">
                  <span class="choice-en">${escapeHtml(p.name)}</span>
                  <span class="choice-vi">${escapeHtml(p.viName)}</span>
                </div>
              `
              )
              .join("")}
          </div>
        </div>
        <div class="curry-pair-box">
          <h3>2. Plus Side</h3>
          <div class="curry-pair-list">
            ${cfg.sides
              .map(
                (s) => `
                <div class="choice-item">
                  <span class="choice-en">${escapeHtml(s.name)}</span>
                  <span class="choice-vi">${escapeHtml(s.viName)}</span>
                </div>
              `
              )
              .join("")}
          </div>
        </div>
      </div>
    </div>
  `;
  return 1;
}

function renderDrinksSection() {
  const coffee = COFFEE_DATA;
  const q = state.searchQuery.trim().toLowerCase();

  const coffeeMatches = matchesSectionText(
    `${coffee.name} ${coffee.viName} ${coffee.description}`,
    ["signature"],
    coffee.priceValue
  );

  const visibleGroups = DRINKS_DATA.groups
    .map((group) => {
      const items = group.items.filter((item) => {
        const textMatch = !q || `${item.name} ${item.viName} ${group.title}`.toLowerCase().includes(q);
        if (!textMatch) return false;
        if (state.activeFilter === "signature") return false;
        return true;
      });
      return { ...group, items };
    })
    .filter((g) => g.items.length > 0);

  const section = document.getElementById("do-uong");
  const totalVisible = (coffeeMatches ? 1 : 0) + visibleGroups.reduce((s, g) => s + g.items.length, 0);
  section.hidden = totalVisible === 0;
  if (totalVisible === 0) return 0;

  const coffeeEl = document.getElementById("coffeeSpotlight");
  coffeeEl.hidden = !coffeeMatches;
  if (coffeeMatches) {
    coffeeEl.innerHTML = `
      <img class="coffee-spotlight-img" src="${coffee.image}" alt="Vietnamese Iced Coffee (Cà phê sữa đá)" loading="lazy" />
      <div class="coffee-spotlight-body">
        <span class="badge badge-signature">House Signature · ${escapeHtml(coffee.size)}</span>
        <h3>${escapeHtml(coffee.name)}</h3>
        <p class="dish-vi">${escapeHtml(coffee.viName)}</p>
        <p>${escapeHtml(coffee.description)}</p>
        <div class="coffee-price">${escapeHtml(coffee.price)} <small style="font-weight:500;opacity:0.8;font-size:0.9rem;">(${escapeHtml(coffee.size)})</small></div>
      </div>
    `;
  }

  const drinksLayout = document.getElementById("drinksLayout");
  drinksLayout.hidden = visibleGroups.length === 0;
  if (visibleGroups.length > 0) {
    drinksLayout.innerHTML = `
      <div>
        <div class="drinks-pricing-bar">
          <span>Regular (16oz): <strong>${escapeHtml(DRINKS_DATA.price16)}</strong></span>
          <span>Large (20oz): <strong>${escapeHtml(DRINKS_DATA.price20)}</strong></span>
          <span>Milk Teas Add Boba: <strong>+${escapeHtml(DRINKS_DATA.bobaPrice)}</strong></span>
        </div>

        ${visibleGroups
          .map(
            (group) => `
            <div class="drink-group-card">
              <div class="drink-group-head">
                <h3>${escapeHtml(group.title)} <small>(${escapeHtml(group.viTitle)})</small></h3>
                <span class="drink-group-note">${escapeHtml(group.note)}</span>
              </div>
              <div class="drink-items-grid">
                ${group.items
                  .map(
                    (item) => `
                    <div class="drink-row">
                      <span class="drink-row-name">${escapeHtml(item.name)}</span>
                      <span class="drink-row-vi">${escapeHtml(item.viName)}</span>
                    </div>
                  `
                  )
                  .join("")}
              </div>
            </div>
          `
          )
          .join("")}
      </div>

      <aside class="drinks-feature-card">
        <img src="${DRINKS_DATA.featureImage}" alt="Fresh Vietnamese iced teas, milk teas with boba, and fruit smoothies" loading="lazy" />
        <div class="drinks-feature-caption">
          16oz $5.50 · 20oz $6.50 · Add boba 75¢
        </div>
      </aside>
    `;
  }

  return totalVisible;
}

function renderAllSections() {
  const counts = [
    renderBanhMiSection(),
    renderSmallSidesSection(),
    renderBunSection(),
    renderSmallSaladsSection(),
    renderRiceSection(),
    renderCurrySection(),
    renderDrinksSection(),
  ];

  const totalVisible = counts.reduce((a, b) => a + b, 0);
  const emptyState = document.getElementById("emptySearchState");
  emptyState.hidden = totalVisible > 0;
  document.getElementById("emptySearchQuery").textContent =
    state.searchQuery.trim() || state.activeFilter;
}

/* ---------- View-Only Dish Modal ---------- */
function findDishById(id) {
  return [...BANH_MI_ITEMS, ...SMALL_SIDES_DATA.items, ...SMALL_SALADS_DATA.items].find((d) => d.id === id);
}

function openDishModal(id) {
  const item = findDishById(id);
  if (!item) return;

  const modal = document.getElementById("dishModal");
  const img = document.getElementById("modalImg");
  img.src = item.largeImage || item.image;
  img.alt = `${item.name} (${item.viName})`;
  img.onerror = () => {
    if (img.src !== item.image) img.src = item.image;
  };

  document.getElementById("modalTitle").textContent = item.number
    ? `#${item.number} ${item.name}`
    : item.name;
  document.getElementById("modalVi").textContent = item.viName;
  document.getElementById("modalPrice").textContent = item.price;
  document.getElementById("modalDesc").textContent = item.description;

  document.getElementById("modalBadges").innerHTML = (item.badges || [])
    .map(
      (b) =>
        `<span class="badge ${b.type === "signature" ? "badge-signature" : "badge-vegetarian"}">${escapeHtml(b.label)}</span>`
    )
    .join("");

  if (typeof modal.showModal === "function") {
    modal.showModal();
  } else {
    modal.setAttribute("open", "");
  }
}

function closeDishModal() {
  const modal = document.getElementById("dishModal");
  if (typeof modal.close === "function" && modal.open) {
    modal.close();
  } else {
    modal.removeAttribute("open");
  }
}

/* ---------- Events ---------- */
function bindEvents() {
  const searchInput = document.getElementById("menuSearchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");

  searchInput.addEventListener("input", () => {
    state.searchQuery = searchInput.value;
    clearSearchBtn.hidden = searchInput.value.length === 0;
    renderAllSections();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    state.searchQuery = "";
    clearSearchBtn.hidden = true;
    renderAllSections();
    searchInput.focus();
  });

  document.getElementById("resetFiltersBtn").addEventListener("click", () => {
    searchInput.value = "";
    state.searchQuery = "";
    state.activeFilter = "all";
    clearSearchBtn.hidden = true;
    document.querySelectorAll(".filter-chip").forEach((c) => {
      c.classList.toggle("is-active", c.dataset.filter === "all");
    });
    renderAllSections();
  });

  document.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.activeFilter = chip.dataset.filter;
      document.querySelectorAll(".filter-chip").forEach((c) => {
        c.classList.toggle("is-active", c === chip);
      });
      renderAllSections();
    });
  });

  document.getElementById("heroSpotlightBtn").addEventListener("click", () => {
    openDishModal("bm-special");
  });

  document.querySelector("main").addEventListener("click", (e) => {
    const modalBtn = e.target.closest("[data-open-modal]");
    if (modalBtn) {
      openDishModal(modalBtn.dataset.openModal);
    }
  });

  document.getElementById("closeModalBtn").addEventListener("click", closeDishModal);
  document.getElementById("dishModal").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeDishModal();
  });
}

/* ---------- Init ---------- */
function init() {
  document.getElementById("heroBaguetteNote").textContent = RESTAURANT_INFO.baguetteBaseNote;
  document.getElementById("footerAbout").textContent = RESTAURANT_INFO.aboutText;
  renderCategoryPills();
  renderHoursAndStatus();
  renderAllSections();
  setupScrollSpy();
  bindEvents();
}

init();
