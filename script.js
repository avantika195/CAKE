(() => {
  const MENU_STORAGE_KEY = "mrsHomebakerMenu";
  const CONTENT_STORAGE_KEY = "mrsHomebakerContent";
  const MENU_ROW_ID = 1;
  const CONTENT_ROW_ID = 1;

  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ADMIN_EMAIL } = window.SITE_CONFIG;
  let supabaseClient = null;

  try {
    supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false }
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
  const galleryForm = document.getElementById("galleryForm");
  const galleryHeadingForm = document.getElementById("galleryHeadingForm");
  const reviewsForm = document.getElementById("reviewsForm");
  const reviewsHeadingForm = document.getElementById("reviewsHeadingForm");
  const contactForm = document.getElementById("contactForm");
  const galleryList = document.getElementById("galleryList");
  const reviewsList = document.getElementById("reviewsList");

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
  let content = null;
  let originalContent = null;

  function escapeHTML(value) {
    return String(value).replace(/[&<>'"]/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    }[char]));
  }

  function readInitialMenu() {
    return [...document.querySelectorAll(".category[id] .flip-card")].map(card => ({
      category: card.closest("section").id,
      title: card.querySelector(".front-content h3")?.textContent.trim() || "Untitled",
      subtitle: card.querySelector(".front-content small")?.textContent.trim() || "Freshly baked",
      image: card.querySelector(".card-front img")?.src || "",
      description: card.querySelector(".card-back p")?.textContent.trim() || "",
      price: card.querySelector(".price")?.textContent.trim() || "Price on request"
    }));
  }

  function normalizeMenuItems(items) {
    return items.filter(item => item && typeof item === "object").map(item => {
      const categoryImage = originalMenu.find(sample => sample.category === item.category)?.image;
      return {
        ...item,
        image: typeof item.image === "string" && item.image.trim()
          ? item.image
          : categoryImage || originalMenu[0]?.image || ""
      };
    });
  }

  function readInitialContent() {
    const gallery = document.getElementById("gallery");
    const reviews = document.getElementById("reviews");
    const contact = document.getElementById("contact");
    return {
      gallery: {
        eyebrow: gallery.querySelector(".eyebrow").textContent.trim(),
        title: gallery.querySelector("h2").textContent.trim(),
        description: gallery.querySelector(".section-heading p").textContent.trim(),
        images: [...gallery.querySelectorAll(".gallery-grid img")].map(image => ({
          image: image.src,
          alt: image.alt
        }))
      },
      reviews: {
        eyebrow: reviews.querySelector(".eyebrow").textContent.trim(),
        title: reviews.querySelector("h2").textContent.trim(),
        description: reviews.querySelector(".section-heading p").textContent.trim(),
        emptyMessage: "Customer reviews will appear here soon.",
        items: []
      },
      contact: {
        eyebrow: contact.querySelector(".eyebrow").textContent.trim(),
        title: contact.querySelector(".section-heading h2").textContent.trim(),
        description: contact.querySelector(".section-heading p").textContent.trim(),
        backgroundImage: "",
        script: contact.querySelector(".contact-script").textContent.trim(),
        orderTitle: contact.querySelector(".contact-order-title").textContent.trim(),
        orderDescription: contact.querySelector(".contact-order-description").textContent.trim(),
        cardBackgroundImage: "",
        feature1: contact.querySelectorAll(".contact-details span")[0].textContent.trim(),
        feature2: contact.querySelectorAll(".contact-details span")[1].textContent.trim(),
        feature3: contact.querySelectorAll(".contact-details span")[2].textContent.trim(),
        phoneLabel: contact.querySelector(".contact-phone-label").textContent.trim(),
        phone: contact.querySelector(".contact-phone").textContent.trim() || "+91 XXXXX XXXXX",
        locationLabel: contact.querySelector(".contact-location-label").textContent.trim(),
        location: contact.querySelector(".contact-location").textContent.trim() || "Your bakery location",
        emailLabel: contact.querySelector(".contact-email-label").textContent.trim(),
        email: "yourbakery@email.com",
        buttonText: contact.querySelector(".contact-button").textContent.trim()
      }
    };
  }

  function readCache(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (err) {
      console.error(`Could not read the saved ${key} copy:`, err);
      return null;
    }
  }

  function cacheMenu() {
    try {
      localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(menu));
    } catch (err) {
      console.error("Could not cache the menu locally:", err);
    }
  }

  function cacheContent() {
    try {
      localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(content));
    } catch (err) {
      console.error("Could not cache site content locally:", err);
    }
  }

  async function saveMenu() {
    if (!supabaseClient) {
      alert("Your change was NOT saved. Supabase is unavailable.");
      return false;
    }
    const { error } = await supabaseClient
      .from("homebaker_menu")
      .upsert({ id: MENU_ROW_ID, items: menu, updated_at: new Date().toISOString() });
    if (error) {
      console.error("Menu save failed:", error);
      alert("Your change was NOT saved. Please check your connection and sign in again.");
      await loadMenu();
      return false;
    }
    cacheMenu();
    return true;
  }

  async function saveContent() {
    if (!supabaseClient) {
      alert("Your change was NOT saved. Supabase is unavailable.");
      return false;
    }
    const { error } = await supabaseClient
      .from("homebaker_content")
      .upsert({ id: CONTENT_ROW_ID, content, updated_at: new Date().toISOString() });
    if (error) {
      console.error("Site content save failed:", error);
      alert("Your change was NOT saved. Please check your connection and sign in again.");
      await loadContent();
      return false;
    }
    cacheContent();
    return true;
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
      grid.replaceChildren();
      menu.filter(item => item.category === category).forEach(item => grid.appendChild(createCard(item)));
    });
    renderMenuAdminList();
  }

  function renderMenuAdminList() {
    list.replaceChildren();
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

  function renderContent() {
    const gallery = document.getElementById("gallery");
    const reviews = document.getElementById("reviews");
    const contact = document.getElementById("contact");

    gallery.querySelector(".eyebrow").textContent = content.gallery.eyebrow;
    gallery.querySelector("h2").textContent = content.gallery.title;
    gallery.querySelector(".section-heading p").textContent = content.gallery.description;
    const galleryGrid = gallery.querySelector(".gallery-grid");
    galleryGrid.replaceChildren();
    content.gallery.images.forEach(item => {
      const image = document.createElement("img");
      image.src = item.image;
      image.alt = item.alt;
      galleryGrid.appendChild(image);
    });

    reviews.querySelector(".eyebrow").textContent = content.reviews.eyebrow;
    reviews.querySelector("h2").textContent = content.reviews.title;
    reviews.querySelector(".section-heading p").textContent = content.reviews.description;
    const reviewsGrid = reviews.querySelector(".reviews-grid");
    reviewsGrid.replaceChildren();
    content.reviews.items.forEach(review => {
      const card = document.createElement("article");
      card.className = "review-card";
      const stars = "★".repeat(Math.max(1, Math.min(5, Number(review.rating) || 5)));
      card.innerHTML = `<div class="review-stars" aria-label="${stars.length} out of 5 stars">${stars}</div>
        <blockquote>${escapeHTML(review.quote)}</blockquote>
        <p class="review-author">${escapeHTML(review.author)}</p>`;
      reviewsGrid.appendChild(card);
    });
    if (!content.reviews.items.length) {
      const empty = document.createElement("p");
      empty.className = "reviews-empty";
      empty.textContent = content.reviews.emptyMessage;
      reviewsGrid.appendChild(empty);
    }

    const contactContent = content.contact;
    contact.querySelector(".section-heading .eyebrow").textContent = contactContent.eyebrow;
    contact.querySelector(".section-heading h2").textContent = contactContent.title;
    contact.querySelector(".section-heading p").textContent = contactContent.description;
    contact.querySelector(".contact-script").textContent = contactContent.script;
    contact.querySelector(".contact-order-title").textContent = contactContent.orderTitle;
    contact.querySelector(".contact-order-description").textContent = contactContent.orderDescription;
    const features = contact.querySelectorAll(".contact-details span");
    [contactContent.feature1, contactContent.feature2, contactContent.feature3]
      .forEach((value, index) => { features[index].textContent = value; });
    contact.querySelector(".contact-phone-label").textContent = contactContent.phoneLabel;
    contact.querySelector(".contact-phone").textContent = contactContent.phone;
    contact.querySelector(".contact-location-label").textContent = contactContent.locationLabel;
    contact.querySelector(".contact-location").textContent = contactContent.location;
    contact.querySelector(".contact-email-label").textContent = contactContent.emailLabel;
    contact.querySelector(".contact-email").textContent = contactContent.email;
    const contactButton = contact.querySelector(".contact-button");
    contactButton.textContent = contactContent.buttonText;
    contactButton.href = `mailto:${contactContent.email}`;
    setBackgroundImage(contact, contactContent.backgroundImage, "rgba(255,250,245,.78)");
    setBackgroundImage(contact.querySelector(".contact-box"), contactContent.cardBackgroundImage, "rgba(255,250,245,.78)");

    renderGalleryAdminList();
    renderReviewsAdminList();
    populateContactForm();
    populateSectionForms();
  }

  function setBackgroundImage(element, imageUrl, overlayColor) {
    if (imageUrl) {
      element.style.backgroundImage = `linear-gradient(${overlayColor}, ${overlayColor}), url(${JSON.stringify(imageUrl)})`;
      element.style.backgroundSize = "cover";
      element.style.backgroundPosition = "center";
    } else {
      element.style.removeProperty("background-image");
      element.style.removeProperty("background-size");
      element.style.removeProperty("background-position");
    }
  }

  function renderGalleryAdminList() {
    galleryList.replaceChildren();
    if (!content.gallery.images.length) {
      galleryList.innerHTML = "<p class='admin-help'>No gallery images. Add one above.</p>";
      return;
    }
    content.gallery.images.forEach((item, index) => {
      const row = makeAdminRow(`${item.alt}`, "Gallery image", index);
      galleryList.appendChild(row);
    });
  }

  function renderReviewsAdminList() {
    reviewsList.replaceChildren();
    if (!content.reviews.items.length) {
      reviewsList.innerHTML = "<p class='admin-help'>No reviews yet. Add a customer review above.</p>";
      return;
    }
    content.reviews.items.forEach((item, index) => {
      reviewsList.appendChild(makeAdminRow(item.author, `${item.rating} stars · ${item.quote}`, index, "review"));
    });
  }

  function makeAdminRow(title, detail, index, type = "gallery") {
    const row = document.createElement("div");
    row.className = "admin-item";
    row.innerHTML = `<div><strong>${escapeHTML(title)}</strong><small>${escapeHTML(detail)}</small></div>
      <div class="admin-item-buttons">
        <button type="button" data-edit-${type}="${index}">Edit</button>
        <button type="button" data-delete-${type}="${index}">Delete</button>
      </div>`;
    return row;
  }

  function populateContactForm() {
    for (const [key, value] of Object.entries(content.contact)) {
      const field = contactForm.elements.namedItem(key);
      if (field) field.value = value;
    }
  }

  function populateSectionForms() {
    for (const [key, value] of Object.entries(content.gallery)) {
      const field = galleryHeadingForm.elements.namedItem(`gallery${key[0].toUpperCase()}${key.slice(1)}`);
      if (field && typeof value === "string") field.value = value;
    }
    for (const [key, value] of Object.entries(content.reviews)) {
      const field = reviewsHeadingForm.elements.namedItem(`reviews${key[0].toUpperCase()}${key.slice(1)}`);
      if (field && typeof value === "string") field.value = value;
    }
  }

  function setFormMode(formElement, title, mode, index) {
    formElement.dataset.editIndex = String(index);
    formElement.querySelector(".admin-item-form-title").textContent = title;
    formElement.querySelector('button[type="submit"]').textContent = mode;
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
    renderMenuAdminList();
    renderGalleryAdminList();
    renderReviewsAdminList();
    populateContactForm();
    populateSectionForms();
  }

  function closeAdminPanel() {
    panel.classList.remove("show");
    overlay.classList.remove("show");
    panel.setAttribute("aria-hidden", "true");
  }

  function clearMenuForm() {
    form.reset();
    editIndex.value = "-1";
    document.getElementById("formTitle").textContent = "Add Menu Card";
  }

  function populateMenuForm(index) {
    const item = menu[index];
    if (!item) return;
    editIndex.value = index;
    Object.keys(fields).forEach(key => { fields[key].value = item[key]; });
    document.getElementById("formTitle").textContent = "Edit Menu Card";
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function updateSectionText(formElement, section, prefix) {
    for (const key of ["eyebrow", "title", "description"]) {
      const field = formElement.elements.namedItem(`${prefix}${key[0].toUpperCase()}${key.slice(1)}`);
      if (field) content[section][key] = field.value.trim();
    }
  }

  function applyCachedContent(saved) {
    if (!saved || typeof saved !== "object") return false;
    try {
      content = {
        gallery: { ...originalContent.gallery, ...saved.gallery, images: saved.gallery.images },
        reviews: { ...originalContent.reviews, ...saved.reviews, items: saved.reviews.items },
        contact: { ...originalContent.contact, ...saved.contact }
      };
      return Array.isArray(content.gallery.images) && Array.isArray(content.reviews.items);
    } catch (err) {
      console.error("Saved site content has an invalid shape:", err);
      return false;
    }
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
      await Promise.all([loadMenu(), loadContent()]);
      openAdminPanel();
    } else if (error.code === "invalid_credentials") {
      keyMessage.textContent = "Incorrect admin key. Please try again.";
    } else {
      console.error("Sign-in failed:", error);
      keyMessage.textContent = "Could not sign in: " + error.message;
    }
  });

  keyInput.addEventListener("keydown", event => {
    if (event.key === "Enter") unlockButton.click();
  });

  document.getElementById("addNewCard").addEventListener("click", () => {
    clearMenuForm();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("cancelEdit").addEventListener("click", clearMenuForm);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const item = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value.trim()]));
    const index = Number(editIndex.value);
    if (index >= 0) menu[index] = item;
    else menu.push(item);
    renderMenu();
    if (await saveMenu()) clearMenuForm();
  });

  list.addEventListener("click", async event => {
    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");
    if (editButton) populateMenuForm(Number(editButton.dataset.edit));
    if (deleteButton) {
      const index = Number(deleteButton.dataset.delete);
      if (confirm(`Remove ${menu[index].title} from the menu?`)) {
        menu.splice(index, 1);
        renderMenu();
        await saveMenu();
      }
    }
  });

  document.getElementById("resetMenu").addEventListener("click", async () => {
    if (confirm("Reset the menu to the original sample cards?")) {
      menu = JSON.parse(JSON.stringify(originalMenu));
      renderMenu();
      clearMenuForm();
      await saveMenu();
    }
  });

  galleryForm.addEventListener("submit", async event => {
    event.preventDefault();
    const image = galleryForm.elements.namedItem("image").value.trim();
    const alt = galleryForm.elements.namedItem("alt").value.trim();
    const index = Number(galleryForm.dataset.editIndex ?? -1);
    if (index >= 0) content.gallery.images[index] = { image, alt };
    else content.gallery.images.push({ image, alt });
    galleryForm.elements.namedItem("image").value = "";
    galleryForm.elements.namedItem("alt").value = "";
    setFormMode(galleryForm, "Add gallery image", "Add Image", -1);
    renderContent();
    await saveContent();
  });

  galleryHeadingForm.addEventListener("submit", async event => {
    event.preventDefault();
    updateSectionText(galleryHeadingForm, "gallery", "gallery");
    renderContent();
    await saveContent();
  });

  galleryList.addEventListener("click", async event => {
    const editButton = event.target.closest("[data-edit-gallery]");
    const deleteButton = event.target.closest("[data-delete-gallery]");
    if (editButton) {
      const index = Number(editButton.dataset.editGallery);
      const item = content.gallery.images[index];
      galleryForm.elements.namedItem("image").value = item.image;
      galleryForm.elements.namedItem("alt").value = item.alt;
      setFormMode(galleryForm, "Edit gallery image", "Save Image", index);
      galleryForm.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (deleteButton) {
      const index = Number(deleteButton.dataset.deleteGallery);
      if (confirm(`Remove gallery image "${content.gallery.images[index].alt}"?`)) {
        content.gallery.images.splice(index, 1);
        renderContent();
        await saveContent();
      }
    }
  });

  reviewsForm.addEventListener("submit", async event => {
    event.preventDefault();
    const authorField = reviewsForm.elements.namedItem("author");
    const quoteField = reviewsForm.elements.namedItem("quote");
    const ratingField = reviewsForm.elements.namedItem("rating");
    const review = {
      author: authorField.value.trim(),
      quote: quoteField.value.trim(),
      rating: Number(ratingField.value)
    };
    const index = Number(reviewsForm.dataset.editIndex ?? -1);
    if (index >= 0) content.reviews.items[index] = review;
    else content.reviews.items.push(review);
    authorField.value = "";
    quoteField.value = "";
    ratingField.value = "5";
    setFormMode(reviewsForm, "Add review", "Add Review", -1);
    renderContent();
    await saveContent();
  });

  reviewsHeadingForm.addEventListener("submit", async event => {
    event.preventDefault();
    updateSectionText(reviewsHeadingForm, "reviews", "reviews");
    content.reviews.emptyMessage = reviewsHeadingForm.elements.namedItem("reviewsEmptyMessage").value.trim();
    renderContent();
    await saveContent();
  });

  reviewsList.addEventListener("click", async event => {
    const editButton = event.target.closest("[data-edit-review]");
    const deleteButton = event.target.closest("[data-delete-review]");
    if (editButton) {
      const index = Number(editButton.dataset.editReview);
      const item = content.reviews.items[index];
      reviewsForm.elements.namedItem("author").value = item.author;
      reviewsForm.elements.namedItem("quote").value = item.quote;
      reviewsForm.elements.namedItem("rating").value = String(item.rating);
      setFormMode(reviewsForm, "Edit review", "Save Review", index);
      reviewsForm.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (deleteButton) {
      const index = Number(deleteButton.dataset.deleteReview);
      if (confirm(`Remove the review from ${content.reviews.items[index].author}?`)) {
        content.reviews.items.splice(index, 1);
        renderContent();
        await saveContent();
      }
    }
  });

  contactForm.addEventListener("submit", async event => {
    event.preventDefault();
    for (const [key, field] of [...contactForm.elements].filter(element => element.name).map(element => [element.name, element])) {
      content.contact[key] = field.value.trim();
    }
    renderContent();
    await saveContent();
  });

  originalMenu = readInitialMenu();
  const savedMenu = readCache(MENU_STORAGE_KEY);
  menu = Array.isArray(savedMenu) ? normalizeMenuItems(savedMenu) : JSON.parse(JSON.stringify(originalMenu));
  renderMenu();

  originalContent = readInitialContent();
  const savedContent = readCache(CONTENT_STORAGE_KEY);
  if (!applyCachedContent(savedContent)) content = JSON.parse(JSON.stringify(originalContent));
  renderContent();

  async function loadMenu() {
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient
      .from("homebaker_menu")
      .select("items")
      .eq("id", MENU_ROW_ID)
      .maybeSingle();
    if (error) {
      console.error("Menu cloud sync failed, staying on the local copy:", error);
      return;
    }
    menu = data && Array.isArray(data.items) ? normalizeMenuItems(data.items) : JSON.parse(JSON.stringify(originalMenu));
    cacheMenu();
    renderMenu();
  }

  async function loadContent() {
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient
      .from("homebaker_content")
      .select("content")
      .eq("id", CONTENT_ROW_ID)
      .maybeSingle();
    if (error) {
      console.error("Site content cloud sync failed, staying on the local copy:", error);
      return;
    }
    if (data && data.content && applyCachedContent(data.content)) {
      cacheContent();
    } else {
      content = JSON.parse(JSON.stringify(originalContent));
    }
    renderContent();
  }

  loadMenu();
  loadContent();
  if (supabaseClient) {
    supabaseClient
      .channel("homebaker_content_changes")
      .on("postgres_changes",
        { event: "*", schema: "public", table: "homebaker_menu", filter: `id=eq.${MENU_ROW_ID}` },
        payload => {
          const items = payload.new && payload.new.items;
          if (Array.isArray(items)) {
            menu = normalizeMenuItems(items);
            cacheMenu();
            renderMenu();
          }
        })
      .on("postgres_changes",
        { event: "*", schema: "public", table: "homebaker_content", filter: `id=eq.${CONTENT_ROW_ID}` },
        payload => {
          if (payload.new && applyCachedContent(payload.new.content)) {
            cacheContent();
            renderContent();
          }
        })
      .subscribe(status => {
        if (status === "SUBSCRIBED") {
          loadMenu();
          loadContent();
        }
      });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        loadMenu();
        loadContent();
      }
    });
  }
})();
