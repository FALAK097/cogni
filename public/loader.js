(function () {
  var script = document.currentScript || document.querySelector("script[data-key]");
  if (!script) return;
  var key = script.getAttribute("data-key");
  if (!key) return;
  var existing = (window.__cogniWidgets = window.__cogniWidgets || {});
  if (existing[key]) return;
  existing[key] = true;

  var base = script.getAttribute("data-base");
  if (!base) {
    try {
      base = new URL(script.src).origin;
    } catch {
      base = location.origin;
    }
  }

  function ink(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return "#ffffff";
    var v = parseInt(m[1], 16);
    var lum = (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255;
    return lum > 0.62 ? "#151b17" : "#ffffff";
  }

  fetch(
    base +
      "/api/widget/" +
      encodeURIComponent(key) +
      "/config?hostname=" +
      encodeURIComponent(location.hostname),
    { credentials: "omit" },
  )
    .then(function (res) {
      return res.ok ? res.json() : null;
    })
    .then(function (payload) {
      if (!payload || !payload.config) return;
      var cfg = payload.config;
      var primary = cfg.primaryColor || "#2d6a4f";
      var fg = ink(primary);
      var left = cfg.position === "bottom-left";
      var size = cfg.launcherSize === "sm" ? 48 : cfg.launcherSize === "lg" ? 64 : 56;

      var host = document.createElement("div");
      host.setAttribute("data-cogni-widget", key);
      document.body.appendChild(host);
      var root = host.attachShadow({ mode: "closed" });

      var style = document.createElement("style");
      style.textContent =
        ":host{all:initial}" +
        ".wrap{position:fixed;bottom:20px;" +
        (left ? "left:20px" : "right:20px") +
        ";z-index:2147483000;display:flex;flex-direction:column;align-items:flex-end;gap:10px;font-family:system-ui,-apple-system,sans-serif}" +
        ".wrap.left{align-items:flex-start}" +
        ".panel{width:min(400px,calc(100vw - 24px));height:min(" +
        (cfg.panelHeight || 640) +
        "px,calc(100vh - 96px));border:0;border-radius:20px;background:#fff;display:none;overflow:hidden}" +
        ".panel.open{display:block}" +
        ".launcher{width:" +
        size +
        "px;height:" +
        size +
        "px;border:0;border-radius:999px;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;background:" +
        primary +
        ";color:" +
        fg +
        ";transition:transform .15s ease-out,opacity .15s ease-out}" +
        ".launcher:hover{opacity:.92}.launcher:active{transform:scale(.95)}.launcher:focus-visible{outline:2px solid " +
        primary +
        ";outline-offset:3px}" +
        ".launcher img{width:100%;height:100%;object-fit:cover;border-radius:999px}";
      root.appendChild(style);

      var wrap = document.createElement("div");
      wrap.className = "wrap" + (left ? " left" : "");
      var iframe = document.createElement("iframe");
      iframe.className = "panel";
      iframe.title = (cfg.agentName || "Chat") + " chat";
      iframe.setAttribute("allow", "clipboard-write");
      var loaded = false;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "launcher";
      btn.setAttribute("aria-label", "Open chat");
      btn.setAttribute("aria-expanded", "false");
      if (cfg.logoUrl) {
        var img = document.createElement("img");
        img.src = cfg.logoUrl;
        img.alt = "";
        btn.appendChild(img);
      } else {
        btn.innerHTML =
          '<svg viewBox="0 0 32 32" width="26" height="26" fill="none" aria-hidden="true"><rect x="2" y="4" width="28" height="24" rx="9" fill="currentColor"/><circle cx="11" cy="15" r="2" fill="' +
          primary +
          '"/><circle cx="21" cy="15" r="2" fill="' +
          primary +
          '"/><path d="M12 20.5c2.5 1.8 5.5 1.8 8 0" stroke="' +
          primary +
          '" stroke-width="2" stroke-linecap="round"/></svg>';
      }

      function setOpen(open) {
        if (open && !loaded) {
          loaded = true;
          iframe.src =
            base +
            "/embed/" +
            encodeURIComponent(key) +
            "?hostname=" +
            encodeURIComponent(location.hostname) +
            "&pageUrl=" +
            encodeURIComponent(location.href) +
            "&referrer=" +
            encodeURIComponent(document.referrer || "") +
            "&embedded=1";
        }
        iframe.classList.toggle("open", open);
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.setAttribute("aria-label", open ? "Close chat" : "Open chat");
        if (open) {
          try {
            iframe.contentWindow.focus();
          } catch {}
        }
      }

      btn.addEventListener("click", function () {
        setOpen(!iframe.classList.contains("open"));
      });

      window.addEventListener("message", function (event) {
        if (event.origin !== base) return;
        if (event.data && event.data.type === "cogni:widget:close") setOpen(false);
      });

      wrap.appendChild(iframe);
      wrap.appendChild(btn);
      root.appendChild(wrap);
    })
    .catch(function () {});
})();
