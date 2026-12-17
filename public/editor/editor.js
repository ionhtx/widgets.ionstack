/* Widget editor: list widgets, edit settings with a form generated from the type's schema, live preview, save. */
(function () {
  "use strict";

  // Widget types offered in "New widget". Add a type here after adding public/types/<id>.js.
  var TYPES = [
    { id: "logo-ticker", name: "Logo Ticker" },
    { id: "slider", name: "Slider" },
    { id: "reviews", name: "Reviews" },
    { id: "coming-soon", name: "Coming Soon" }
  ];

  var API = location.origin + "/api/";
  var BASE = location.origin + "/";
  var TOKEN_KEY = "ionw.token";

  var token = null;
  try { token = localStorage.getItem(TOKEN_KEY); } catch (e) {}

  var state = { widgets: [], current: null, def: null, settings: null, dirty: false };

  function $(s) { return document.querySelector(s); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // ---------- API ----------
  function api(method, path, body) {
    var headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = token;
    return fetch(API + path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        if (r.status === 204) return null;
        return r.json().catch(function () { return {}; }).then(function (j) {
          if ((r.status === 401 || r.status === 403) && path.indexOf("auth-with-password") < 0) {
            logout();
            throw new Error("Please log in again.");
          }
          if (!r.ok) {
            var msg = (j && j.message) || "Request failed (" + r.status + ").";
            var keys = j && j.data ? Object.keys(j.data) : [];
            if (keys.length && j.data[keys[0]].message) msg = keys[0] + ": " + j.data[keys[0]].message;
            throw new Error(msg);
          }
          return j;
        });
      });
  }

  // ---------- auth ----------
  function showLogin() { $("#app").hidden = true; $("#login").hidden = false; }
  function logout() {
    token = null;
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
    state.dirty = false;
    showLogin();
  }
  $("#login-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = ev.target;
    $("#login-error").textContent = "";
    api("POST", "collections/_superusers/auth-with-password", { identity: f.identity.value, password: f.password.value })
      .then(function (j) {
        token = j.token;
        try { localStorage.setItem(TOKEN_KEY, token); } catch (e) {}
        f.password.value = "";
        start();
      })
      .catch(function (e) { $("#login-error").textContent = e.message; });
  });
  $("#logout").addEventListener("click", function () { if (confirmDiscard()) logout(); });

  // Forgot password: ask PocketBase to email a reset link (needs SMTP
  // configured on the server). Always show the same message so the form
  // never reveals whether an email is registered.
  $("#forgot").addEventListener("click", function () {
    $("#login-form").hidden = true;
    $("#reset-form").hidden = false;
    $("#reset-form").email.focus();
  });
  $("#back-to-login").addEventListener("click", function () {
    $("#reset-form").hidden = true;
    $("#login-form").hidden = false;
  });
  $("#reset-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = ev.target.email.value.trim();
    $("#reset-status").textContent = "Sending…";
    api("POST", "collections/_superusers/request-password-reset", { email: email })
      .catch(function () { /* same message either way */ })
      .then(function () {
        $("#reset-status").textContent =
          "If that email is registered, a reset link is on its way. Check your inbox (and spam).";
      });
  });

  // ---------- list ----------
  function start() {
    return api("GET", "collections/widgets/records?perPage=500&sort=name").then(function (j) {
      $("#login").hidden = true;
      $("#app").hidden = false;
      state.widgets = j.items;
      renderList();
    });
  }

  function renderList() {
    var ul = $("#widgets");
    ul.innerHTML = "";
    state.widgets.forEach(function (w) {
      var li = el("li"), b = el("button");
      b.type = "button";
      b.appendChild(document.createTextNode(w.name || w.slug));
      b.appendChild(el("small", null, w.slug));
      b.setAttribute("aria-current", state.current && state.current.id === w.id ? "true" : "false");
      b.addEventListener("click", function () { select(w); });
      li.appendChild(b);
      ul.appendChild(li);
    });
  }

  function confirmDiscard() {
    return !state.dirty || confirm("You have unsaved changes. Discard them?");
  }

  // ---------- editing ----------
  function select(w) {
    if (state.current && state.current.id === w.id) return;
    if (!confirmDiscard()) return;
    IonWidgets.loadType(w.type).then(function (def) {
      state.current = w;
      state.def = def;
      state.settings = IonWidgets.resolve(def, w.settings);
      setDirty(false);
      $("#status").textContent = "";
      $("#empty").hidden = true;
      $("#panel").hidden = false;
      $("#w-name").value = w.name || "";
      $("#w-meta").textContent = w.slug + " · " + (def.name || w.type);
      $("#preview-title").textContent = "Preview — " + (def.name || w.type);
      $("#embed").value = embedCode(w.slug);
      buildForm(def, state.settings);
      renderList();
      preview();
    }).catch(function (e) { alert(e.message); });
  }

  function embedCode(slug) {
    return '<script src="' + BASE + 'platform.js" async></script>\n<div class="ion-widget" data-id="' + slug + '"></div>';
  }

  function buildForm(def, s) {
    var root = $("#fields"), groups = {};
    root.innerHTML = "";
    def.schema.forEach(function (f) {
      var g = f.group || "Settings";
      if (!groups[g]) {
        groups[g] = el("fieldset");
        groups[g].appendChild(el("legend", null, g));
        root.appendChild(groups[g]);
      }
      groups[g].appendChild(field(f, s[f.key]));
    });
  }

  // One form control per schema field type. onChange(value) fires with valid values only.
  function field(f, value) {
    var wrap = el("div", "field");
    var label = el("label", null, f.label);
    wrap.appendChild(label);
    if (f.type === "list") return listField(f, value, wrap);
    if (f.type === "toggle") wrap.classList.add("inline");
    var input = control(f, value, "f-" + f.key, function (v) { update(f.key, v); });
    label.htmlFor = "f-" + f.key;
    wrap.appendChild(input);
    return wrap;
  }

  function control(f, value, id, onChange) {
    if (f.type === "color") return colorControl(f, value, id, onChange);
    var input;
    switch (f.type) {
      case "textarea":
        input = el("textarea");
        input.rows = 3;
        input.value = value;
        break;
      case "toggle":
        input = el("input");
        input.type = "checkbox";
        input.checked = value;
        break;
      case "select":
      case "font":
        input = el("select");
        var opts = f.type === "font" ? IonWidgets.fonts.map(function (n) { return [n, n]; }) : f.options;
        opts.forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; input.appendChild(op); });
        input.value = value;
        break;
      case "number":
        input = el("input");
        input.type = "number";
        if (f.min != null) input.min = f.min;
        if (f.max != null) input.max = f.max;
        if (f.step != null) input.step = f.step;
        input.value = value;
        break;
      case "datetime":
        input = el("input");
        input.type = "datetime-local";
        input.value = toLocalInput(value);
        break;
      default:
        input = el("input");
        input.type = f.type === "url" ? "url" : "text";
        if (f.type === "url") input.placeholder = "https://…";
        input.value = value;
    }
    input.id = id;
    input.addEventListener(f.type === "toggle" || f.type === "select" || f.type === "font" ? "change" : "input", function () {
      var v = read(f, input);
      input.classList.toggle("invalid", v === undefined);
      if (v !== undefined) onChange(v);
    });
    return input;
  }

  function colorControl(f, value, id, onChange) {
    var row = el("div", "color");
    var pick = el("input"), txt = el("input");
    pick.type = "color";
    pick.setAttribute("aria-label", f.label + " picker");
    txt.type = "text";
    txt.id = id;
    txt.value = value;
    if (/^#[0-9a-f]{6}$/i.test(value)) pick.value = value;
    pick.addEventListener("input", function () { txt.value = pick.value; txt.classList.remove("invalid"); onChange(pick.value); });
    txt.addEventListener("input", function () {
      var ok = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(txt.value);
      txt.classList.toggle("invalid", !ok);
      if (!ok) return;
      if (/^#[0-9a-f]{6}$/i.test(txt.value)) pick.value = txt.value;
      onChange(txt.value);
    });
    row.appendChild(pick);
    row.appendChild(txt);
    return row;
  }

  // Repeatable list: add / remove / reorder items, each with its own sub-fields.
  // Typing updates settings in place (no re-render, focus is kept); add/remove/reorder rebuilds the list.
  function listField(f, value, wrap) {
    var items = Array.isArray(value) ? value : [];
    var list = el("div", "list-items");
    var add = el("button", "btn small", "+ Add " + (f.itemLabel || "item").toLowerCase());
    add.type = "button";
    wrap.appendChild(list);
    wrap.appendChild(add);

    function commit() { update(f.key, items.slice()); }
    function blank() {
      var o = {};
      (f.fields || []).forEach(function (sf) { o[sf.key] = sf["default"]; });
      return o;
    }
    function rebuild() {
      list.innerHTML = "";
      if (!items.length) list.appendChild(el("p", "hint", "No items yet."));
      items.forEach(function (item, i) {
        var card = el("div", "list-item");
        var head = el("div", "list-head");
        head.appendChild(el("strong", null, (f.itemLabel || "Item") + " " + (i + 1)));
        var btns = el("span", "list-btns");
        [["↑", "Move up", i === 0, function () { items.splice(i - 1, 0, items.splice(i, 1)[0]); }],
         ["↓", "Move down", i === items.length - 1, function () { items.splice(i + 1, 0, items.splice(i, 1)[0]); }],
         ["✕", "Remove", false, function () { items.splice(i, 1); }]].forEach(function (b) {
          var btn = el("button", "btn small ghost", b[0]);
          btn.type = "button";
          btn.title = b[1];
          btn.setAttribute("aria-label", b[1] + " " + (f.itemLabel || "item").toLowerCase() + " " + (i + 1));
          btn.disabled = b[2];
          btn.addEventListener("click", function () { b[3](); rebuild(); commit(); });
          btns.appendChild(btn);
        });
        head.appendChild(btns);
        card.appendChild(head);
        (f.fields || []).forEach(function (sf) {
          var sub = el("div", "field" + (sf.type === "toggle" ? " inline" : ""));
          var lab = el("label", null, sf.label);
          var cid = "f-" + f.key + "-" + i + "-" + sf.key;
          lab.htmlFor = cid;
          sub.appendChild(lab);
          sub.appendChild(control(sf, item[sf.key], cid, function (v) { item[sf.key] = v; commit(); }));
          card.appendChild(sub);
        });
        list.appendChild(card);
      });
      add.disabled = items.length >= (f.maxItems || 50);
    }
    add.addEventListener("click", function () { items.push(blank()); rebuild(); commit(); });
    rebuild();
    return wrap;
  }

  // Returns the control's value in the setting's type, or undefined while it's invalid.
  function read(f, input) {
    switch (f.type) {
      case "toggle": return input.checked;
      case "number": {
        var n = parseFloat(input.value);
        return isFinite(n) ? n : undefined;
      }
      case "datetime": return input.value ? new Date(input.value).toISOString() : undefined;
      case "url": return input.value === "" || /^https?:\/\/[^\s"'<>]+$/i.test(input.value) ? input.value : undefined;
      default: return input.value;
    }
  }

  function toLocalInput(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function update(key, v) {
    state.settings[key] = v;
    setDirty(true);
    schedulePreview();
  }

  $("#w-name").addEventListener("input", function () { setDirty(true); });

  function setDirty(d) {
    state.dirty = d;
    $("#save").disabled = !d;
    if (d) $("#status").textContent = "Unsaved changes";
  }

  // ---------- preview ----------
  var previewTimer = null;
  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(preview, 120);
  }
  function preview() {
    if (!state.current) return;
    IonWidgets.render($("#preview"), state.current.type, state.settings);
  }

  function segmented(sel, apply) {
    var seg = $(sel);
    seg.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      Array.prototype.forEach.call(seg.children, function (c) { c.classList.toggle("on", c === b); });
      apply(b);
    });
  }
  segmented("#width-seg", function (b) { $("#frame").style.width = b.dataset.w; });
  segmented("#bg-seg", function (b) { $("#frame").style.background = b.dataset.bg; });

  // ---------- save / copy / delete ----------
  function save() {
    if (!state.current || !state.dirty) return;
    var w = state.current;
    var body = { name: $("#w-name").value.trim(), settings: IonWidgets.resolve(state.def, state.settings) };
    $("#save").disabled = true;
    $("#status").textContent = "Saving…";
    api("PATCH", "collections/widgets/records/" + w.id, body)
      .then(function (rec) {
        state.widgets = state.widgets.map(function (x) { return x.id === rec.id ? rec : x; });
        state.current = rec;
        setDirty(false);
        $("#status").textContent = "Saved. Live on refresh.";
        renderList();
      })
      .catch(function (e) { $("#status").textContent = e.message; $("#save").disabled = false; });
  }
  $("#save").addEventListener("click", save);
  document.addEventListener("keydown", function (ev) {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "s") { ev.preventDefault(); save(); }
  });

  $("#copy").addEventListener("click", function () {
    var t = $("#embed");
    var done = function () { $("#copy").textContent = "Copied"; setTimeout(function () { $("#copy").textContent = "Copy embed code"; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, function () { t.select(); });
    else { t.select(); document.execCommand("copy"); done(); }
  });

  $("#delete").addEventListener("click", function () {
    var w = state.current;
    if (!w || !confirm('Delete "' + (w.name || w.slug) + '"? Pages that embed it will show nothing.')) return;
    api("DELETE", "collections/widgets/records/" + w.id).then(function () {
      state.widgets = state.widgets.filter(function (x) { return x.id !== w.id; });
      state.current = null;
      setDirty(false);
      $("#status").textContent = "";
      $("#panel").hidden = true;
      $("#empty").hidden = false;
      $("#preview-title").textContent = "Preview";
      $("#preview").innerHTML = "";
      if ($("#preview").shadowRoot) $("#preview").shadowRoot.innerHTML = "";
      renderList();
    }).catch(function (e) { alert(e.message); });
  });

  // ---------- new / duplicate ----------
  var dialog = $("#new-dialog"), newForm = $("#new-form"), copyFrom = null;
  TYPES.forEach(function (t) { var o = el("option", null, t.name); o.value = t.id; $("#new-type").appendChild(o); });

  function slugify(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64); }
  var slugEdited = false;
  newForm.name.addEventListener("input", function () { if (!slugEdited) newForm.slug.value = slugify(newForm.name.value); });
  newForm.slug.addEventListener("input", function () { slugEdited = true; });

  function openNew(source) {
    if (!confirmDiscard()) return;
    copyFrom = source || null;
    slugEdited = false;
    newForm.reset();
    $("#new-error").textContent = "";
    $("#new-title").textContent = source ? "Duplicate widget" : "New widget";
    $("#new-type").disabled = !!source;
    if (source) {
      $("#new-type").value = source.type;
      newForm.name.value = (source.name || source.slug) + " (copy)";
      newForm.slug.value = slugify(source.slug + "-copy");
    }
    dialog.showModal();
    newForm.name.focus();
  }
  $("#new").addEventListener("click", function () { openNew(null); });
  $("#duplicate").addEventListener("click", function () { openNew(state.current); });

  newForm.addEventListener("submit", function (ev) {
    if (ev.submitter && ev.submitter.value === "cancel") return; // closes the dialog
    ev.preventDefault();
    var body = {
      name: newForm.name.value.trim(),
      slug: newForm.slug.value.trim(),
      type: copyFrom ? copyFrom.type : newForm.type.value,
      settings: copyFrom ? IonWidgets.resolve(state.def, state.settings) : {}
    };
    api("POST", "collections/widgets/records", body).then(function (rec) {
      dialog.close();
      state.widgets.push(rec);
      state.widgets.sort(function (a, b) { return (a.name || a.slug).localeCompare(b.name || b.slug); });
      state.dirty = false;
      select(rec);
    }).catch(function (e) {
      $("#new-error").textContent = /slug/.test(e.message) && /unique|exists/i.test(e.message) ? "That ID is already used." : e.message;
    });
  });

  window.addEventListener("beforeunload", function (ev) {
    if (state.dirty) { ev.preventDefault(); ev.returnValue = ""; }
  });

  // ---------- boot ----------
  // TEMPORARY Dec 16: login disabled for testing at owner's request — re-enable by
  // flipping TEMP_LOGIN_DISABLED in pb/pb_hooks/widgets.pb.js (see that file).
  // The server flag is the single source of truth; if it can't be read, fail
  // closed and require login as before.
  fetch(BASE + "editor-auth.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .catch(function () { return {}; })
    .then(function (cfg) {
      if (cfg && cfg.loginDisabled) {
        token = null;
        $("#temp-banner").hidden = false;
        $("#logout").hidden = true;
        start().catch(function (e) { alert(e.message); });
      } else if (token) start().catch(showLogin);
      else showLogin();
    });
})();
