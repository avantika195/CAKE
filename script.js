(() => {
  const STORAGE_KEY = "mrsHomebakerMenu";

  // ---- Supabase cloud sync (settings live in config.js) ----
  // The admin password is NOT in this code. Supabase Auth checks it, and the
  // database only accepts changes from the signed-in admin.
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ADMIN_EMAIL } = window.SITE_CONFIG;
  const MENU_ROW_ID = 1; // fixed row in the menu table that holds the whole menu

  let supabaseClient = null;

  try {
    supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false } // password is asked again after a reload
    });
  } catch (err) {
    console.error("Supabase init failed, showing the local copy only:", err);
  }

  const categoryNames = {
    cakes: "Cakes",
    brownies: "Brownies",
    desserts: "Desserts",
    cookies: "Cookies"
  };

  const dots = document.getElementById("adminDots");
  const keyWidget = document.getElementById("adminKeyWidget");
  const keyInput = document.getElementById("adminKeyInput");
  const keyMessage = document.getElementById("adminKeyMessage");
  const panel = document.getElementById("adminPanel");
  const overlay = document.getElementById("adminOverlay");
  const form = document.getElementById("cardForm");
  const list = document.getElementById("adminList");
  const editIndex = document.getElementById("editIndex");

  const fields = {
    category: document.getElementById("cardCategory"),
    title: document.getElementById("cardTitle"),
    subtitle: document.getElementById("cardSubtitle"),
    image: document.getElementById("cardImage"),
    description: document.getElementById("cardDescription"),
    price: document.getElementById("cardPrice")
  };

  let menu = [];
  let originalMenu = [];

  function escapeHTML(value) {
    return String(value).replace(/[&<>'"]/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    }[char]));
  }

  function readInitialMenu() {
    const cards = [...document.querySelectorAll(".category[id] .flip-card")];
    return cards.map(card => {
      const section = card.closest("section");
      return {
        category: section.id,
        title: card.querySelector(".front-content h3")?.textContent.trim() || "Untitled",
        subtitle: card.querySelector(".front-content small")?.textContent.trim() || "Freshly baked",
        image: card.querySelector(".card-front img")?.src || "",
        description: card.querySelector(".card-back p")?.textContent.trim() || "",
        price: card.querySelector(".price")?.textContent.trim() || "Price on request"
      };
    });
  }

  function cacheMenu() {
    // Local copy so the page still shows the latest menu if the cloud is unreachable.
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(menu)); } catch {}
  }

  async function saveMenu() {
    let error = new Error("No connection to Supabase");
    if (supabaseClient) {
      ({ error } = await supabaseClient
        .from("homebaker_menu")
        .upsert({ id: MENU_ROW_ID, items: menu, updated_at: new Date().toISOString() }));
    }
    if (error) {
      console.error("Cloud save failed:", error);
      alert("Your change was NOT saved. Please check your connection, reload and sign in again.");
      await loadMenu(); // put back what everyone else is seeing
      return;
    }
    cacheMenu();
  }

  function createCard(item) {
    const card = document.createElement("article");
    card.className = "flip-card";
    card.tabIndex = 0;
    card.innerHTML = `
      <div class="flip-inner">
        <div class="card-face card-front">
          <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}">
          <div class="front-content"><h3>${escapeHTML(item.title)}</h3><small>${escapeHTML(item.subtitle)}</small></div>
        </div>
        <div class="card-face card-back">
          <h3>${escapeHTML(item.title)}</h3>
          <p>${escapeHTML(item.description)}</p>
          <span class="price">${escapeHTML(item.price)}</span>
        </div>
      </div>`;
    return card;
  }

  function renderMenu() {
    Object.keys(categoryNames).forEach(category => {
      const section = document.getElementById(category);
      if (!section) return;
      const grid = section.querySelector(".menu-grid");
      grid.innerHTML = "";
      menu.filter(item => item.category === category).forEach(item => grid.appendChild(createCard(item)));
    });
    renderAdminList();
  }

  function renderAdminList() {
    list.innerHTML = "";
    if (!menu.length) {
      list.innerHTML = "<p class='admin-help'>No menu cards yet. Add your first card above.</p>";
      return;
    }
    menu.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "admin-item";
      row.innerHTML = `
        <div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(categoryNames[item.category] || item.category)} · ${escapeHTML(item.price)}</small></div>
        <div class="admin-item-buttons">
          <button type="button" data-edit="${index}">Edit</button>
          <button type="button" data-delete="${index}">Delete</button>
        </div>`;
      list.appendChild(row);
    });
  }

  function openKeyWidget() {
    keyWidget.classList.add("show");
    keyWidget.setAttribute("aria-hidden", "false");
    keyInput.focus();
  }

  function closeKeyWidget() {
    keyWidget.classList.remove("show");
    keyWidget.setAttribute("aria-hidden", "true");
    keyMessage.textContent = "";
    keyInput.value = "";
  }

  function openAdminPanel() {
    panel.classList.add("show");
    overlay.classList.add("show");
    panel.setAttribute("aria-hidden", "false");
    closeKeyWidget();
    renderAdminList();
  }

  function closeAdminPanel() {
    panel.classList.remove("show");
    overlay.classList.remove("show");
    panel.setAttribute("aria-hidden", "true");
  }

  function clearForm() {
    form.reset();
    editIndex.value = "-1";
    document.getElementById("formTitle").textContent = "Add Menu Card";
  }

  function populateForm(index) {
    const item = menu[index];
    if (!item) return;
    editIndex.value = index;
    fields.category.value = item.category;
    fields.title.value = item.title;
    fields.subtitle.value = item.subtitle;
    fields.image.value = item.image;
    fields.description.value = item.description;
    fields.price.value = item.price;
    document.getElementById("formTitle").textContent = "Edit Menu Card";
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  dots.addEventListener("click", openKeyWidget);
  document.getElementById("closeKeyWidget").addEventListener("click", closeKeyWidget);
  document.getElementById("closeAdminPanel").addEventListener("click", closeAdminPanel);
  overlay.addEventListener("click", closeAdminPanel);

  const unlockButton = document.getElementById("unlockAdmin");

  unlockButton.addEventListener("click", async () => {
    if (unlockButton.disabled) return;
    if (!supabaseClient) {
      keyMessage.textContent = "Cannot connect. Please try again.";
      return;
    }
    unlockButton.disabled = true;
    keyMessage.textContent = "";
    const { error } = await supabaseClient.auth.signInWithPassword({
      email: ADMIN_EMAIL,
      password: keyInput.value
    });
    unlockButton.disabled = false;
    if (!error) {
      await loadMenu(); // always edit the latest menu
      openAdminPanel();
    } else if (error.code === "invalid_credentials") {
      keyMessage.textContent = "Incorrect admin key. Please try again.";
    } else {
      console.error("Sign-in failed:", error);
      keyMessage.textContent = "Could not sign in: " + error.message;
    }
  });

  keyInput.addEventListener("keydown", event => {
    if (event.key === "Enter") document.getElementById("unlockAdmin").click();
  });

  document.getElementById("addNewCard").addEventListener("click", () => {
    clearForm();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.getElementById("cancelEdit").addEventListener("click", clearForm);

  form.addEventListener("submit", event => {
    event.preventDefault();
    const item = {
      category: fields.category.value,
      title: fields.title.value.trim(),
      subtitle: fields.subtitle.value.trim(),
      image: fields.image.value.trim(),
      description: fields.description.value.trim(),
      price: fields.price.value.trim()
    };
    const index = Number(editIndex.value);
    if (index >= 0) menu[index] = item;
    else menu.push(item);
    saveMenu();
    renderMenu();
    clearForm();
  });

  list.addEventListener("click", event => {
    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");
    if (editButton) populateForm(Number(editButton.dataset.edit));
    if (deleteButton) {
      const index = Number(deleteButton.dataset.delete);
      if (confirm(`Remove ${menu[index].title} from the menu?`)) {
        menu.splice(index, 1);
        saveMenu();
        renderMenu();
      }
    }
  });

  document.getElementById("resetMenu").addEventListener("click", () => {
    if (confirm("Reset the menu to the original sample cards? Your current browser-saved edits will be removed.")) {
      menu = JSON.parse(JSON.stringify(originalMenu));
      saveMenu();
      renderMenu();
      clearForm();
    }
  });

  originalMenu = readInitialMenu();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    menu = Array.isArray(saved) ? saved : JSON.parse(JSON.stringify(originalMenu));
  } catch {
    menu = JSON.parse(JSON.stringify(originalMenu));
  }
  renderMenu();

  function showMenu(items) {
    menu = items;
    cacheMenu();
    renderMenu();
  }

  async function loadMenu() {
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient
      .from("homebaker_menu")
      .select("items")
      .eq("id", MENU_ROW_ID)
      .maybeSingle();

    if (error) {
      console.error("Cloud sync error, staying on local copy:", error);
    } else {
      // No row yet means no admin has saved: show the sample menu.
      showMenu(data && Array.isArray(data.items) ? data.items : JSON.parse(JSON.stringify(originalMenu)));
    }
  }

  // Load the cloud copy on startup and listen for live changes,
  // so an admin edit on any device reaches every open copy of this page.
  loadMenu();
  if (supabaseClient) {
    supabaseClient
      .channel("homebaker_menu_changes")
      .on("postgres_changes",
        { event: "*", schema: "public", table: "homebaker_menu", filter: `id=eq.${MENU_ROW_ID}` },
        payload => {
          const items = payload.new && payload.new.items;
          if (Array.isArray(items)) showMenu(items);
        })
      .subscribe(status => {
        if (status === "SUBSCRIBED") loadMenu(); // catch up after a reconnect
      });

    // Phones pause background tabs, so refresh when the page is viewed again.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) loadMenu();
    });
  }
})();
