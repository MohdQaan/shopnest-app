(function () {
  const form = document.getElementById("item-form");
  const input = document.getElementById("item-name");
  const charCountEl = document.getElementById("char-count");
  const submitBtn = document.getElementById("submit-btn");
  const submitLabel = document.getElementById("submit-label");
  const statusEl = document.getElementById("status");
  const listEl = document.getElementById("items-list");
  const countEl = document.getElementById("items-count");
  const searchInput = document.getElementById("search-input");
  const sortSelect = document.getElementById("sort-select");
  const refreshBtn = document.getElementById("refresh-btn");
  const refreshIcon = document.getElementById("refresh-icon");
  const apiDot = document.getElementById("api-dot");
  const apiStatusText = document.getElementById("api-status-text");
  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const themeLabel = document.getElementById("theme-label");
  const toastEl = document.getElementById("toast");

  const AVATAR_GRADIENTS = [
    "linear-gradient(135deg, #6366f1, #06b6d4)",
    "linear-gradient(135deg, #ec4899, #f97316)",
    "linear-gradient(135deg, #10b981, #3b82f6)",
    "linear-gradient(135deg, #8b5cf6, #ec4899)",
    "linear-gradient(135deg, #f59e0b, #ef4444)",
  ];

  let allItems = [];
  let toastTimer = null;

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("shopnest-theme", theme);
    if (theme === "light") {
      themeIcon.textContent = "🌙";
      themeLabel.textContent = "Dark";
    } else {
      themeIcon.textContent = "☀️";
      themeLabel.textContent = "Light";
    }
  }

  function initTheme() {
    const saved = localStorage.getItem("shopnest-theme");
    applyTheme(saved === "light" ? "light" : "dark");
  }

  function showToast(message, isError) {
    toastEl.textContent = message;
    toastEl.classList.toggle("error", Boolean(isError));
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 2600);
  }

  function setApiStatus(state) {
    apiDot.classList.remove("online", "offline");
    if (state === "online") {
      apiDot.classList.add("online");
      apiStatusText.textContent = "API Connected";
    } else if (state === "offline") {
      apiDot.classList.add("offline");
      apiStatusText.textContent = "API Unreachable";
    } else {
      apiStatusText.textContent = "Checking API...";
    }
  }

  function setInlineError(message) {
    statusEl.textContent = message || "";
  }

  function updateCharCounter() {
    const len = input.value.length;
    charCountEl.textContent = `${len}/100`;
    charCountEl.classList.remove("near-limit", "at-limit");
    if (len >= 100) {
      charCountEl.classList.add("at-limit");
    } else if (len >= 85) {
      charCountEl.classList.add("near-limit");
    }
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 10) return "Just now";
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return date.toLocaleDateString();
  }

  function renderLoading() {
    listEl.innerHTML = "";
    for (let i = 0; i < 3; i += 1) {
      const li = document.createElement("li");
      li.className = "skeleton";
      listEl.appendChild(li);
    }
  }

  function getFilteredAndSortedItems() {
    const query = searchInput.value.trim().toLowerCase();
    const filtered = query
      ? allItems.filter(function (item) {
          return String(item.name || "").toLowerCase().includes(query);
        })
      : allItems.slice();

    const mode = sortSelect.value;
    if (mode === "oldest") {
      filtered.sort(function (a, b) {
        return (a.id || 0) - (b.id || 0);
      });
    } else if (mode === "az") {
      filtered.sort(function (a, b) {
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
    } else {
      filtered.sort(function (a, b) {
        return (b.id || 0) - (a.id || 0);
      });
    }
    return filtered;
  }

  function renderItems() {
    const items = getFilteredAndSortedItems();
    countEl.textContent = String(items.length);
    listEl.innerHTML = "";

    if (items.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      const hasSearch = searchInput.value.trim().length > 0;
      empty.textContent = hasSearch
        ? "No matching items found. Try another filter."
        : "No items yet. Add your first item above!";
      listEl.appendChild(empty);
      return;
    }

    items.forEach(function (item, idx) {
      const li = document.createElement("li");
      li.className = "item-card";
      li.style.animationDelay = `${Math.min(idx * 25, 200)}ms`;

      const main = document.createElement("div");
      main.className = "item-main";

      const avatar = document.createElement("div");
      avatar.className = "item-avatar";
      avatar.style.background = AVATAR_GRADIENTS[(item.id || idx) % AVATAR_GRADIENTS.length];
      avatar.textContent = String(item.name || "?").trim().charAt(0).toUpperCase() || "?";

      const info = document.createElement("div");
      info.className = "item-info";

      const nameEl = document.createElement("div");
      nameEl.className = "item-name";
      nameEl.textContent = item.name;

      const metaEl = document.createElement("div");
      metaEl.className = "item-meta";
      const rel = formatRelativeTime(item.created_at);
      const fullDate = item.created_at ? new Date(item.created_at).toLocaleString() : "";
      metaEl.textContent = `#${item.id}` + (rel ? ` • ${rel}` : "");
      if (fullDate) {
        metaEl.title = fullDate;
      }

      info.appendChild(nameEl);
      info.appendChild(metaEl);
      main.appendChild(avatar);
      main.appendChild(info);

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "copy-btn";
      copyBtn.textContent = "Copy";
      copyBtn.addEventListener("click", async function () {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(item.name);
          }
          copyBtn.textContent = "Copied!";
          copyBtn.classList.add("copied");
          showToast(`Copied "${item.name}"`);
          setTimeout(function () {
            copyBtn.textContent = "Copy";
            copyBtn.classList.remove("copied");
          }, 1400);
        } catch (_err) {
          showToast("Could not copy to clipboard", true);
        }
      });

      li.appendChild(main);
      li.appendChild(copyBtn);
      listEl.appendChild(li);
    });
  }

  async function loadItems(showSkeleton) {
    if (showSkeleton) {
      renderLoading();
    }
    try {
      const response = await fetch("/api/items");
      if (!response.ok) {
        throw new Error(`Failed to load items (${response.status})`);
      }
      const data = await response.json();
      allItems = Array.isArray(data) ? data : [];
      setApiStatus("online");
      setInlineError("");
      renderItems();
    } catch (err) {
      setApiStatus("offline");
      setInlineError(err.message || "Unable to load items.");
      if (allItems.length === 0) {
        renderItems();
      }
    }
  }

  function setSubmitting(isSubmitting) {
    submitBtn.disabled = isSubmitting;
    if (isSubmitting) {
      submitLabel.innerHTML = '<span class="spinner" aria-hidden="true"></span> Adding...';
    } else {
      submitLabel.textContent = "+ Add Item";
    }
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const name = input.value.trim();
    if (name.length < 1 || name.length > 100) {
      setInlineError("Item name must be between 1 and 100 characters.");
      input.focus();
      return;
    }

    setInlineError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name }),
      });

      if (!response.ok) {
        throw new Error(`Failed to add item (${response.status})`);
      }

      input.value = "";
      updateCharCounter();
      showToast(`Added "${name}"`);
      await loadItems(false);
    } catch (err) {
      setApiStatus("offline");
      setInlineError(err.message || "Unable to add item.");
      showToast("Failed to add item", true);
    } finally {
      setSubmitting(false);
    }
  });

  input.addEventListener("input", function () {
    updateCharCounter();
    if (statusEl.textContent) {
      setInlineError("");
    }
  });

  document.querySelectorAll(".chip[data-fill]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      input.value = chip.getAttribute("data-fill") || "";
      updateCharCounter();
      setInlineError("");
      input.focus();
    });
  });

  searchInput.addEventListener("input", renderItems);
  sortSelect.addEventListener("change", renderItems);

  refreshBtn.addEventListener("click", function () {
    refreshIcon.classList.remove("spin-once");
    void refreshIcon.offsetWidth;
    refreshIcon.classList.add("spin-once");
    loadItems(false);
  });

  themeToggle.addEventListener("click", function () {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "light" ? "dark" : "light");
  });

  document.addEventListener("DOMContentLoaded", function () {
    initTheme();
    updateCharCounter();
    loadItems(true);
  });
})();
