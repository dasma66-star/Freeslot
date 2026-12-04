/**
 * ============================================================================
 * FREESLOT — SHARED CORE (core.js)
 * ============================================================================
 * Loaded by every page. Exposes a single global `FS` with:
 *   - Error types   FreeSlotError, ValidationError, AuthError, StorageError
 *   - Validate      input validators that THROW on bad input
 *   - safe()        wraps any button/form handler: catches thrown errors and
 *                   shows them next to the offending field, in an error box,
 *                   or as a toast — so a user mistake never fails silently
 *   - Store         localStorage access with error handling
 *   - Auth          prototype sign-up / log-in / session (browser only)
 *   - Notify        per-user notifications + the header bell panel
 *   - toast(), escapeHtml(), time helpers
 *
 * NOTE: Auth here is a front-end prototype. Accounts live in this browser's
 * localStorage. Real authentication must move to the server before launch.
 * ============================================================================
 */
(function (global) {
  "use strict";

  /* ------------------------------------------------------------------------
   * 1. ERROR TYPES
   * ---------------------------------------------------------------------- */
  class FreeSlotError extends Error {
    /**
     * @param {string} message  human-readable message shown to the user
     * @param {string} [field]  id of the input the error belongs to
     */
    constructor(message, field) {
      super(message);
      this.name = "FreeSlotError";
      this.field = field || null;
    }
  }

  class ValidationError extends FreeSlotError {
    constructor(message, field) {
      super(message, field);
      this.name = "ValidationError";
    }
  }

  class AuthError extends FreeSlotError {
    constructor(message, field, { silent = false } = {}) {
      super(message, field);
      this.name = "AuthError";
      this.silent = silent; // silent = we're redirecting, nothing to show
    }
  }

  class StorageError extends FreeSlotError {
    constructor(message) {
      super(message);
      this.name = "StorageError";
    }
  }

  function fail(message, field) {
    throw new ValidationError(message, field);
  }

  /* ------------------------------------------------------------------------
   * 2. HELPERS
   * ---------------------------------------------------------------------- */
  function escapeHtml(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  }

  function toMinutes(timeStr) {
    const [h, m] = String(timeStr).split(":").map(Number);
    return h * 60 + m;
  }

  function minutesToTime(mins) {
    return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  }

  function fmt12(timeStr) {
    const m = toMinutes(timeStr);
    const h = Math.floor(m / 60);
    return { text: `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")}`, suffix: h >= 12 ? "PM" : "AM" };
  }

  function fmtRange(start, end) {
    const a = fmt12(start);
    const b = fmt12(end);
    return a.suffix === b.suffix ? `${a.text} – ${b.text} ${b.suffix}` : `${a.text} ${a.suffix} – ${b.text} ${b.suffix}`;
  }

  function fmtDuration(mins) {
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const r = mins % 60;
    return r ? `${h}h ${r}m` : `${h} hour${h > 1 ? "s" : ""}`;
  }

  function dateKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function parseDateKey(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key))) return null;
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
  }

  function initials(name) {
    return String(name || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase();
  }

  function timeAgo(ts) {
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return "Just now";
    const m = Math.round(s / 60);
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.round(h / 24);
    return d === 1 ? "Yesterday" : `${d} days ago`;
  }

  /* ------------------------------------------------------------------------
   * 3. VALIDATORS — each returns the cleaned value or THROWS ValidationError
   * ---------------------------------------------------------------------- */
  const PATTERNS = {
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    courseCode: /^[A-Z]{2,5} ?\d{3}[A-Z]?$/,
    time: /^([01]\d|2[0-3]):([0-5]\d)$/,
    inviteCode: /^[A-Z0-9]{2,10}-[A-Z0-9]{2,8}$/,
  };

  const Validate = {
    required(value, label, field) {
      if (value === undefined || value === null || String(value).trim() === "") fail(`${label} is required.`, field);
      return value;
    },

    text(value, label, { min = 1, max = 120, field } = {}) {
      const v = String(value ?? "").trim();
      if (!v) fail(`${label} is required.`, field);
      if (v.length < min) fail(`${label} must be at least ${min} characters.`, field);
      if (v.length > max) fail(`${label} must be ${max} characters or fewer.`, field);
      return v;
    },

    personName(value, field) {
      const v = Validate.text(value, "Full name", { min: 3, max: 60, field }).replace(/\s+/g, " ");
      if (!/^[\p{L}][\p{L} .'-]*$/u.test(v)) fail("Your name can only contain letters, spaces, hyphens and apostrophes.", field);
      if (v.split(" ").length < 2) fail("Please enter your first and last name.", field);
      return v;
    },

    email(value, field) {
      const v = Validate.text(value, "Email", { max: 120, field }).toLowerCase();
      if (!PATTERNS.email.test(v)) fail("Enter a valid email address, e.g. name@st.knust.edu.gh.", field);
      return v;
    },

    password(value, field) {
      const v = String(value ?? "");
      if (!v) fail("Password is required.", field);
      if (v.length < 8) fail("Password must be at least 8 characters.", field);
      if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) fail("Password must include at least one letter and one number.", field);
      return v;
    },

    integer(value, label, { min = -Infinity, max = Infinity, field } = {}) {
      if (value === "" || value === null || value === undefined) fail(`${label} is required.`, field);
      const n = Number(value);
      if (!Number.isInteger(n)) fail(`${label} must be a whole number.`, field);
      if (n < min || n > max) fail(`${label} must be between ${min} and ${max}.`, field);
      return n;
    },

    oneOf(value, allowed, label, field) {
      if (value === "" || value === null || value === undefined) fail(`Please choose your ${label.toLowerCase()}.`, field);
      if (!allowed.map(String).includes(String(value))) fail(`“${value}” isn't a valid ${label.toLowerCase()}.`, field);
      return value;
    },

    time(value, label, field) {
      if (!PATTERNS.time.test(String(value || ""))) fail(`${label} must be a valid time (HH:MM).`, field);
      return toMinutes(value);
    },

    /** Validates a start/end pair. Returns { start, end } in minutes. */
    timeRange(start, end, { startField, endField, earliest = 0, latest = 24 * 60, minDuration = 15 } = {}) {
      const s = Validate.time(start, "Start time", startField);
      const e = Validate.time(end, "End time", endField);
      if (e <= s) fail("End time must be later than start time.", endField);
      if (e - s < minDuration) fail(`That's too short — make it at least ${minDuration} minutes.`, endField);
      if (s < earliest) fail(`Start time can't be earlier than ${minutesToTime(earliest)}.`, startField);
      if (e > latest) fail(`End time can't be later than ${minutesToTime(latest)}.`, endField);
      return { start: s, end: e };
    },

    courseCode(value, field) {
      const v = Validate.text(value, "Course code", { max: 10, field }).toUpperCase().replace(/\s+/g, " ");
      if (!PATTERNS.courseCode.test(v)) fail("Course codes look like “CSM 351” — 2–5 letters, then 3 digits.", field);
      return v.replace(/^([A-Z]+) ?/, "$1 ");
    },

    url(value, field) {
      const v = Validate.text(value, "Meeting link", { max: 300, field });
      let parsed;
      try {
        parsed = new URL(v);
      } catch (e) {
        fail("Enter a full meeting link, starting with https://", field);
      }
      if (!/^https?:$/.test(parsed.protocol)) fail("Meeting links must start with http:// or https://", field);
      return v;
    },

    inviteCode(value, field) {
      const v = Validate.text(value, "Invite code", { field }).toUpperCase();
      if (!PATTERNS.inviteCode.test(v)) fail("Invite codes look like “CSM351-G4” (letters/numbers, a dash, then more).", field);
      return v;
    },

    dateKey(value, label = "Date", field) {
      const d = parseDateKey(value);
      if (!d) fail(`${label} isn't a valid date.`, field);
      return d;
    },
  };

  /* ------------------------------------------------------------------------
   * 4. STORAGE
   * ---------------------------------------------------------------------- */
  const Store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        console.warn(`[FreeSlot] Could not read "${key}"`, e);
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        throw new StorageError("We couldn't save that — your browser's storage is full or blocked.");
      }
    },
    remove(key) {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        /* nothing to do */
      }
    },
  };

  /* ------------------------------------------------------------------------
   * 5. UI FEEDBACK — toast, field errors, error boxes
   * ---------------------------------------------------------------------- */
  const TOAST_ICONS = {
    success: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
    error: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5M12 7.5h.01"/>',
  };
  let toastTimer;

  function toast(message, type = "success") {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.className = `toast ${type}`;
    el.innerHTML = `<svg class="icon" viewBox="0 0 24 24">${TOAST_ICONS[type] || TOAST_ICONS.info}</svg><span>${escapeHtml(message)}</span>`;
    void el.offsetWidth; // restart the transition
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), type === "error" ? 4500 : 3200);
  }

  function clearFieldError(el) {
    el.classList.remove("invalid");
    el.removeAttribute("aria-invalid");
    const group = el.closest(".form-group") || el.parentElement;
    const msg = group && group.querySelector(`.field-error[data-for="${el.id}"]`);
    if (msg) msg.remove();
  }

  function showFieldError(fieldId, message) {
    const el = document.getElementById(fieldId);
    if (!el || el.offsetParent === null) return false; // missing or hidden
    el.classList.add("invalid");
    el.setAttribute("aria-invalid", "true");
    const group = el.closest(".form-group") || el.parentElement;
    let msg = group.querySelector(`.field-error[data-for="${fieldId}"]`);
    if (!msg) {
      msg = document.createElement("p");
      msg.className = "field-error";
      msg.id = `${fieldId}-error`;
      msg.dataset.for = fieldId;
      msg.setAttribute("role", "alert");
      group.appendChild(msg);
    }
    msg.textContent = message;
    el.setAttribute("aria-describedby", msg.id);
    if (typeof el.focus === "function") el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const clear = () => clearFieldError(el);
    el.addEventListener("input", clear, { once: true });
    el.addEventListener("change", clear, { once: true });
    return true;
  }

  function clearErrors(root) {
    if (!root) return;
    root.querySelectorAll(".invalid").forEach((el) => {
      el.classList.remove("invalid");
      el.removeAttribute("aria-invalid");
    });
    root.querySelectorAll(".field-error").forEach((el) => el.remove());
  }

  function showBox(id, message) {
    const box = document.getElementById(id);
    if (!box) return false;
    box.textContent = message;
    box.className = "slot-block error";
    return true;
  }

  /** Shows an error to the user in the most specific place available. */
  function report(err, opts = {}) {
    if (err && err.silent) return;
    if (err instanceof FreeSlotError) {
      if (err.field && showFieldError(err.field, err.message)) return;
      if (opts.errorBox && showBox(opts.errorBox, err.message)) return;
      toast(err.message, "error");
      return;
    }
    console.error("[FreeSlot] Unexpected error:", err);
    toast("Something went wrong on our side. Please try again.", "error");
  }

  /**
   * Wraps a handler so any thrown error is caught and shown to the user.
   * Works with sync and async handlers, form submits and plain clicks.
   *   const save = FS.safe(function (event) { ...throw new FS.ValidationError(...) }, { errorBox: "x" });
   */
  function safe(fn, opts = {}) {
    return function (...args) {
      const ev = args[0];
      if (ev && ev.type === "submit" && typeof ev.preventDefault === "function") ev.preventDefault();

      const form =
        (opts.form && document.getElementById(opts.form)) ||
        (ev && ev.target && typeof ev.target.closest === "function" ? ev.target.closest("form") : null);
      clearErrors(form);
      if (opts.errorBox) {
        const box = document.getElementById(opts.errorBox);
        if (box && box.classList.contains("error")) box.classList.add("hidden");
      }

      try {
        const result = fn.apply(this, args);
        if (result && typeof result.then === "function") {
          return result.catch((e) => report(e, opts));
        }
        return result;
      } catch (e) {
        report(e, opts);
        return undefined;
      }
    };
  }

  // Last line of defence: nothing should ever fail silently.
  global.addEventListener("error", (e) => {
    if (e.error) report(e.error);
  });
  global.addEventListener("unhandledrejection", (e) => report(e.reason));

  /* ------------------------------------------------------------------------
   * 6. AUTH (prototype — browser storage only)
   * ---------------------------------------------------------------------- */
  const USERS_KEY = "freeslot.users";
  const SESSION_KEY = "freeslot.session";
  const ALLOWED_NEXT = ["app.html", "booking.html"];

  function randomSalt() {
    const bytes = new Uint8Array(16);
    global.crypto.getRandomValues(bytes);
    return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(`${salt}:${password}`);
    if (global.crypto && global.crypto.subtle) {
      const buf = await global.crypto.subtle.digest("SHA-256", data);
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Fallback for non-secure contexts (e.g. some file:// setups)
    let h = 0x811c9dc5;
    for (const b of data) h = Math.imul(h ^ b, 0x01000193) >>> 0;
    return `fnv-${h.toString(16)}`;
  }

  function publicUser(u) {
    if (!u) return null;
    const { passwordHash, salt, ...rest } = u;
    return rest;
  }

  const Auth = {
    users() {
      return Store.get(USERS_KEY, {});
    },

    emailExists(email) {
      return Boolean(Auth.users()[email]);
    },

    async signUp(profile, password) {
      const users = Auth.users();
      if (users[profile.email]) {
        throw new AuthError("An account with this email already exists. Try logging in instead.", "su-email");
      }
      const salt = randomSalt();
      users[profile.email] = { ...profile, salt, passwordHash: await hashPassword(password, salt), createdAt: Date.now() };
      Store.set(USERS_KEY, users);
      Store.set(SESSION_KEY, profile.email);
      return publicUser(users[profile.email]);
    },

    async logIn(email, password) {
      const user = Auth.users()[email];
      if (!user) throw new AuthError("We couldn't find an account with that email.", "li-email");
      if ((await hashPassword(password, user.salt)) !== user.passwordHash) {
        throw new AuthError("Incorrect password. Please try again.", "li-password");
      }
      Store.set(SESSION_KEY, email);
      return publicUser(user);
    },

    logOut() {
      Store.remove(SESSION_KEY);
    },

    current() {
      const email = Store.get(SESSION_KEY, null);
      return email ? publicUser(Auth.users()[email]) : null;
    },

    /** Returns the signed-in user, or redirects to the login page. */
    require() {
      const user = Auth.current();
      if (!user) {
        const here = location.pathname.split("/").pop() + location.hash;
        location.replace(`./auth.html?mode=login&next=${encodeURIComponent(here)}`);
        throw new AuthError("Please log in to continue.", null, { silent: true });
      }
      return user;
    },

    /** Only allow redirects back to our own pages (prevents open redirects). */
    safeNext(next) {
      const page = String(next || "").split(/[?#]/)[0];
      return ALLOWED_NEXT.includes(page) ? next : "app.html";
    },
  };

  /** Storage key scoped to the signed-in user, e.g. "freeslot.plans.ama@x.com". */
  function userKey(name) {
    const u = Auth.current();
    if (!u) throw new AuthError("Your session has ended. Please log in again.");
    return `freeslot.${name}.${u.email}`;
  }

  /* ------------------------------------------------------------------------
   * 7. NOTIFICATIONS + HEADER (bell panel & account menu)
   * ---------------------------------------------------------------------- */
  const NOTIF_ICONS = {
    group: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.5 6.5 0 0 1 21.5 20"/>',
    meeting: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/><path d="m9 15 2 2 4-4"/>',
    plan: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    info: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
  };

  const Notify = {
    key() {
      const u = Auth.current();
      return u ? `freeslot.notifs.${u.email}` : null;
    },
    list() {
      const k = Notify.key();
      return k ? Store.get(k, []) : [];
    },
    save(items) {
      const k = Notify.key();
      if (k) Store.set(k, items.slice(0, 40));
      renderNotifications();
    },
    add(text, { type = "info", link = null } = {}) {
      if (!text) throw new FreeSlotError("A notification needs a message.");
      const items = Notify.list();
      items.unshift({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text, type, link, time: Date.now(), read: false });
      Notify.save(items);
    },
    seed(items) {
      const now = Date.now();
      Notify.save(items.map((n, i) => ({ id: `seed-${i}-${now}`, read: false, time: now - i * 60000 * 7, ...n })));
    },
    markRead(id) {
      Notify.save(Notify.list().map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    markAllRead() {
      Notify.save(Notify.list().map((n) => ({ ...n, read: true })));
    },
    clear() {
      Notify.save([]);
    },
    unreadCount() {
      return Notify.list().filter((n) => !n.read).length;
    },
  };

  let openPopover = null;

  function closePopover() {
    if (!openPopover) return;
    openPopover.panel.classList.add("hidden");
    openPopover.button.setAttribute("aria-expanded", "false");
    openPopover = null;
  }

  function togglePopover(button, panel) {
    const isOpen = openPopover && openPopover.panel === panel;
    closePopover();
    if (isOpen) return;
    panel.classList.remove("hidden");
    button.setAttribute("aria-expanded", "true");
    openPopover = { button, panel };
    renderNotifications(); // refresh "time ago" labels
    const first = panel.querySelector("button:not(:disabled), a");
    if (first) first.focus({ preventScroll: true });
  }

  document.addEventListener("click", (e) => {
    if (openPopover && !openPopover.panel.contains(e.target) && !openPopover.button.contains(e.target)) closePopover();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openPopover) {
      const btn = openPopover.button;
      closePopover();
      btn.focus();
    }
  });

  function followLink(link) {
    if (!link) return;
    const [page, hash] = link.split("#");
    const current = location.pathname.split("/").pop() || "index.html";
    if (page === current && hash && typeof FS.onNavigate === "function") {
      FS.onNavigate(hash);
    } else {
      location.href = `./${link}`;
    }
  }

  function renderNotifications() {
    const badge = document.getElementById("notif-badge");
    const list = document.getElementById("notif-list");
    const btn = document.getElementById("notif-btn");
    if (!badge || !list) return;

    const items = Notify.list();
    const unread = items.filter((n) => !n.read).length;
    badge.textContent = unread > 9 ? "9+" : unread;
    badge.classList.toggle("hidden", unread === 0);
    if (btn) btn.setAttribute("aria-label", `Notifications${unread ? `, ${unread} unread` : ""}`);

    const markBtn = document.getElementById("notif-mark-all");
    if (markBtn) markBtn.disabled = unread === 0;

    list.innerHTML = items.length
      ? items
          .map(
            (n) => `<li class="notif-item${n.read ? "" : " unread"}">
              <button type="button" data-id="${escapeHtml(n.id)}">
                <span class="notif-icon ${escapeHtml(n.type)}"><svg class="icon" viewBox="0 0 24 24">${NOTIF_ICONS[n.type] || NOTIF_ICONS.info}</svg></span>
                <span class="notif-body"><span class="notif-text">${escapeHtml(n.text)}</span><span class="notif-time">${timeAgo(n.time)}</span></span>
                ${n.read ? "" : '<span class="unread-dot" aria-label="Unread"></span>'}
              </button>
            </li>`,
          )
          .join("")
      : `<li class="notif-empty">You're all caught up.</li>`;
  }

  /** Wires the shared header: greeting, notification bell and account menu. */
  function initHeader(user) {
    const nameEl = document.getElementById("user-name");
    const avatarEl = document.getElementById("user-avatar");
    if (nameEl) nameEl.textContent = user.name.split(" ")[0];
    if (avatarEl) avatarEl.textContent = initials(user.name);

    // Notification bell
    const notifBtn = document.getElementById("notif-btn");
    if (notifBtn) {
      const panel = document.createElement("div");
      panel.className = "popover hidden";
      panel.id = "notif-panel";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", "Notifications");
      panel.innerHTML = `
        <div class="popover-head">
          <strong>Notifications</strong>
          <button type="button" class="link-btn" id="notif-mark-all">Mark all as read</button>
        </div>
        <ul class="notif-list" id="notif-list"></ul>
        <div class="popover-foot"><button type="button" class="link-btn" id="notif-clear">Clear all</button></div>`;
      notifBtn.parentElement.appendChild(panel);
      notifBtn.setAttribute("aria-haspopup", "dialog");
      notifBtn.setAttribute("aria-expanded", "false");
      notifBtn.setAttribute("aria-controls", "notif-panel");
      notifBtn.addEventListener("click", safe(() => togglePopover(notifBtn, panel)));

      panel.querySelector("#notif-mark-all").addEventListener(
        "click",
        safe(() => {
          if (!Notify.unreadCount()) throw new FreeSlotError("No unread notifications.");
          Notify.markAllRead();
          toast("All notifications marked as read");
        }),
      );
      panel.querySelector("#notif-clear").addEventListener(
        "click",
        safe(() => {
          if (!Notify.list().length) throw new FreeSlotError("There are no notifications to clear.");
          Notify.clear();
        }),
      );
      panel.querySelector("#notif-list").addEventListener(
        "click",
        safe((e) => {
          const item = e.target.closest("button[data-id]");
          if (!item) return;
          const n = Notify.list().find((x) => x.id === item.dataset.id);
          if (!n) throw new FreeSlotError("That notification no longer exists.");
          Notify.markRead(n.id);
          closePopover();
          followLink(n.link);
        }),
      );
      renderNotifications();
    }

    // Account menu
    const menuBtn = document.getElementById("menu-btn");
    if (menuBtn) {
      const panel = document.createElement("div");
      panel.className = "popover popover-sm hidden";
      panel.id = "menu-panel";
      panel.setAttribute("role", "menu");
      const groupCount = (user.courses || []).filter((c) => c.findGroup).length;
      panel.innerHTML = `
        <div class="menu-profile">
          <span class="greeting-avatar">${escapeHtml(initials(user.name))}</span>
          <span><strong>${escapeHtml(user.name)}</strong><small>${escapeHtml(user.program)} · Level ${escapeHtml(user.level)}</small></span>
        </div>
        <div class="menu-stats">
          <span><b>${(user.courses || []).length}</b> courses</span>
          <span><b>${groupCount}</b> group${groupCount === 1 ? "" : "s"}</span>
          <span><b>Sem ${escapeHtml(user.semester)}</b> current</span>
        </div>
        <a role="menuitem" class="menu-item" href="./index.html">Visit home page</a>
        <button role="menuitem" type="button" class="menu-item danger" id="logout-btn">Log out</button>`;
      menuBtn.parentElement.appendChild(panel);
      menuBtn.setAttribute("aria-haspopup", "menu");
      menuBtn.setAttribute("aria-expanded", "false");
      menuBtn.addEventListener("click", safe(() => togglePopover(menuBtn, panel)));
      panel.querySelector("#logout-btn").addEventListener(
        "click",
        safe(() => {
          Auth.logOut();
          location.href = "./index.html";
        }),
      );
    }
  }

  /* ------------------------------------------------------------------------
   * 8. EXPORT
   * ---------------------------------------------------------------------- */
  const FS = {
    FreeSlotError,
    ValidationError,
    AuthError,
    StorageError,
    Validate,
    Store,
    Auth,
    Notify,
    userKey,
    safe,
    report,
    toast,
    showFieldError,
    clearErrors,
    initHeader,
    escapeHtml,
    toMinutes,
    minutesToTime,
    fmtRange,
    fmtDuration,
    dateKey,
    parseDateKey,
    initials,
    timeAgo,
    onNavigate: null,
  };

  global.FS = FS;
})(window);
