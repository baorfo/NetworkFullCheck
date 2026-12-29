/* Kore Net Diag - index.js (gerado de src/index.template.js + data/services.json; não editar à mão)
 * Runtime: Kore desktop (Electron), avaliado como new Function("fetch", "localStorage", "kore", source).
 * Permissões: ui.inject, ui.network, storage.read. */
(function () {
  "use strict";

  var DATA = /*__SERVICES__*/ {"version":1,"note":"Endpoints medidos nesta máquina em 2026-12-29 com CORS aberto (ACAO=*). Editar aqui e rodar `node src/build.mjs` embute os dados em index.js.","speed":{"down":"https://speed.cloudflare.com/__down?bytes={bytes}","up":"https://speed.cloudflare.com/__up","ping":"https://speed.cloudflare.com/__down?bytes=0","pingSamples":8,"pingTimeoutMs":6000,"downWarmupBytes":5000000,"downSizesBytes":[5000000,10000000,25000000,50000000],"downTimeoutMs":60000,"upWarmupBytes":2000000,"upSizesBytes":[2000000,5000000,10000000,25000000],"upTimeoutMs":90000},"identity":[{"id":"ipwho","label":"ipwho.is","kind":"json","url":"https://ipwho.is/"},{"id":"ipinfo","label":"ipinfo.io","kind":"json","url":"https://ipinfo.io/json"},{"id":"ipapiis","label":"ipapi.is","kind":"json","url":"https://api.ipapi.is/"},{"id":"ident","label":"ident.me","kind":"json","url":"https://ident.me/json"},{"id":"cfwww","label":"cloudflare.com/cdn-cgi/trace","kind":"trace","url":"https://www.cloudflare.com/cdn-cgi/trace"},{"id":"cf4","label":"1.1.1.1/cdn-cgi/trace (IPv4)","kind":"trace","url":"https://1.1.1.1/cdn-cgi/trace"}],"ipv4":{"label":"4.ident.me (IPv4)","url":"https://4.ident.me/json"},"ipv6":{"label":"6.ident.me (IPv6)","url":"https://6.ident.me/json"},"dns":{"label":"edns.ip-api.com","url":"https://edns.ip-api.com/json"},"headers":{"label":"httpbin.org/headers","url":"https://httpbin.org/headers"},"proxyFlags":{"label":"ip-api.com (flags proxy/hosting/mobile)","url":"http://ip-api.com/json/?fields=status,message,country,countryCode,regionName,city,isp,org,as,asname,query,proxy,hosting,mobile","note":"HTTP apenas; se o host bloquear por mixed content a seção continua sem flags."},"ipLookup":"https://ipwho.is/{ip}","webrtc":{"timeoutMs":6000,"iceServers":[{"urls":["stun:stun.l.google.com:19302","stun:stun.cloudflare.com:3478"]}]},"portProbe":{"host":"127.0.0.1","timeoutMs":1200,"concurrency":6,"ports":[{"port":1080,"proto":"SOCKS","label":"SOCKS genérico"},{"port":1081,"proto":"SOCKS","label":"SOCKS alternativo"},{"port":10808,"proto":"SOCKS","label":"v2rayN SOCKS"},{"port":10809,"proto":"HTTP","label":"v2rayN HTTP"},{"port":10810,"proto":"mixed","label":"v2rayN mixed"},{"port":3128,"proto":"HTTP","label":"Squid / proxy HTTP"},{"port":3129,"proto":"HTTP","label":"proxy HTTP alternativo"},{"port":7890,"proto":"HTTP","label":"Clash HTTP/mixed"},{"port":7891,"proto":"SOCKS","label":"Clash SOCKS"},{"port":7892,"proto":"HTTP","label":"Clash"},{"port":7893,"proto":"mixed","label":"Clash"},{"port":7895,"proto":"mixed","label":"Clash"},{"port":7897,"proto":"mixed","label":"Clash Verge"},{"port":8000,"proto":"HTTP","label":"HTTP alternativo"},{"port":8080,"proto":"HTTP","label":"proxy HTTP comum"},{"port":8081,"proto":"HTTP","label":"proxy HTTP alternativo"},{"port":8118,"proto":"HTTP","label":"Privoxy"},{"port":8119,"proto":"HTTP","label":"Privoxy alternativo"},{"port":8888,"proto":"HTTP","label":"proxy HTTP comum"},{"port":8889,"proto":"HTTP","label":"proxy HTTP alternativo"},{"port":9000,"proto":"HTTP","label":"HTTP alternativo"},{"port":9050,"proto":"SOCKS","label":"Tor SOCKS"},{"port":9090,"proto":"HTTP","label":"HTTP alternativo"},{"port":9150,"proto":"SOCKS","label":"Tor Browser SOCKS"}]}};
  var VERSION = "1.1.1";
  var PLUGIN_ID = "kore-net-diag";
  var sdk = typeof kore !== "undefined" ? kore : (typeof window !== "undefined" ? window.KorePlugins : null);
  if (!sdk || typeof sdk.registerPanel !== "function") return;
  if (!DATA) return;

  // ---------------------------------------------------------------------------
  // Utilidades puras
  // ---------------------------------------------------------------------------

  function now() {
    return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  }

  function round(n, digits) {
    var f = Math.pow(10, digits);
    return Math.round(n * f) / f;
  }

  function fmtMbps(v) {
    if (v == null || !isFinite(v)) return "—";
    if (v >= 100) return String(Math.round(v));
    if (v >= 10) return v.toFixed(1);
    return v.toFixed(2);
  }

  function fmtMs(v) {
    if (v == null || !isFinite(v)) return "—";
    if (v >= 100) return String(Math.round(v));
    return v.toFixed(1);
  }

  function fmtMB(bytes) {
    if (!isFinite(bytes)) return "—";
    return (bytes / 1e6).toFixed(1) + " MB";
  }

  function fmtClock(ts) {
    try {
      return new Date(ts).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch (e) {
      return new Date(ts).toISOString();
    }
  }

  function errText(err) {
    if (!err) return "erro desconhecido";
    if (err.name === "AbortError") return "tempo esgotado";
    if (err.name === "TypeError" && /fetch|network/i.test(String(err.message || ""))) return "falha de rede, CORS ou conteúdo misto (" + String(err.message || "") + ")";
    return String(err.message || err);
  }

  function parseJson(text) {
    try { return JSON.parse(text); } catch (e) { return null; }
  }

  function parseTrace(text) {
    var out = {};
    String(text || "").split(/\r?\n/).forEach(function (line) {
      var i = line.indexOf("=");
      if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    });
    return out;
  }

  function isV6(ip) {
    return typeof ip === "string" && ip.indexOf(":") >= 0;
  }

  function normalizeIp(ip) {
    if (typeof ip !== "string") return "";
    var s = ip.trim().toLowerCase();
    if (s.indexOf("::ffff:") === 0) s = s.slice(7);
    return s;
  }

  function isPrivateIp(ip) {
    var s = normalizeIp(ip);
    if (!s) return true;
    if (isV6(s)) {
      if (s === "::1" || s === "::") return true;
      if (s.indexOf("fe80:") === 0 || s.indexOf("fc") === 0 || s.indexOf("fd") === 0) return true;
      if (/^ff[0-9a-f]{2}:/.test(s)) return true;
      return false;
    }
    var parts = s.split(".").map(function (x) { return parseInt(x, 10); });
    if (parts.length !== 4 || parts.some(function (n) { return isNaN(n) || n < 0 || n > 255; })) return true;
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    if (parts[0] >= 224) return true;
    return false;
  }

  function unique(arr) {
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var k = String(arr[i]);
      if (!seen[k]) { seen[k] = true; out.push(arr[i]); }
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Persistência (localStorage injetado pelo host, prefixado por pluginId)
  // ---------------------------------------------------------------------------

  function storageGet(key) {
    try {
      var v = localStorage.getItem(key);
      return v == null ? null : v;
    } catch (e) { return null; }
  }

  function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* storage indisponível */ }
  }

  function readLastRun() {
    var raw = storageGet("lastRun");
    if (!raw) return null;
    var parsed = parseJson(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  }

  // ---------------------------------------------------------------------------
  // Estado do modelo (persiste entre renders do painel)
  // ---------------------------------------------------------------------------

  function emptySpeed() {
    return {
      status: "idle", error: "",
      stage: "", progress: 0, indeterminate: false, progressText: "",
      ping: null, jitter: null, pingMin: null,
      down: null, up: null
    };
  }

  function emptyProxy() {
    return {
      status: "idle", error: "", progress: 0, progressText: "",
      ports: [], scanned: 0, totalPorts: DATA.portProbe.ports.length,
      flags: null, flagsError: ""
    };
  }

  function emptyLeak() {
    return {
      status: "idle", error: "",
      checks: [], identity: [], ipv4: null, ipv6: null,
      webrtc: null, dns: null, headers: null, headerHits: [],
      memory: null, updatedAt: null
    };
  }

  var model = {
    tab: storageGet("pref.tab") || "speed",
    speed: emptySpeed(),
    proxy: emptyProxy(),
    leak: emptyLeak(),
    lastRun: readLastRun(),
    lastMemory: null,
    view: null
  };
  if (["speed", "proxy", "leak"].indexOf(model.tab) < 0) model.tab = "speed";

  function anyRunning() {
    return model.speed.status === "running" || model.proxy.status === "running" || model.leak.status === "running";
  }

  function saveLastRun() {
    var summary = {
      at: Date.now(),
      speed: model.speed.down && model.speed.up ? {
        down: round(model.speed.down.mbps, 1),
        up: round(model.speed.up.mbps, 1),
        ping: model.speed.ping == null ? null : round(model.speed.ping, 1),
        jitter: model.speed.jitter == null ? null : round(model.speed.jitter, 1)
      } : null,
      proxyOpen: (model.proxy.ports || []).filter(function (p) { return p.state === "aberto"; }).length,
      proxySuspect: (model.proxy.ports || []).filter(function (p) { return p.state === "sem-resposta"; }).length,
      leak: model.leak.checks && model.leak.checks.length ? {
        ok: model.leak.checks.filter(function (c) { return c.state === "ok"; }).length,
        warn: model.leak.checks.filter(function (c) { return c.state === "warn"; }).length,
        bad: model.leak.checks.filter(function (c) { return c.state === "bad"; }).length
      } : null
    };
    model.lastRun = summary;
    storageSet("lastRun", JSON.stringify(summary));
  }

  // ---------------------------------------------------------------------------
  // Primitivas de rede (usam o fetch injetado pelo host)
  // ---------------------------------------------------------------------------

  function makeCtx() {
    return { alive: true, ctl: new Set() };
  }

  function cleanupCtx(ctx) {
    if (!ctx) return;
    ctx.alive = false;
    ctx.ctl.forEach(function (c) { try { c.abort(); } catch (e) {} });
    ctx.ctl.clear();
  }

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function fetchText(ctx, url, timeoutMs, opts) {
    if (!ctx.alive) throw new Error("sessão encerrada");
    var ctl = new AbortController();
    ctx.ctl.add(ctl);
    var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeoutMs || 15000);
    try {
      var init = {};
      if (opts) for (var k in opts) if (Object.prototype.hasOwnProperty.call(opts, k)) init[k] = opts[k];
      init.signal = ctl.signal;
      if (!init.cache) init.cache = "no-store";
      var res = await fetch(url, init);
      var text = await res.text();
      return { ok: res.ok, status: res.status, text: text };
    } finally {
      clearTimeout(timer);
      ctx.ctl.delete(ctl);
    }
  }

  async function fetchJson(ctx, url, timeoutMs) {
    var r = await fetchText(ctx, url, timeoutMs || 12000);
    var json = parseJson(r.text);
    if (!r.ok) throw new Error("HTTP " + r.status);
    if (json == null) throw new Error("resposta não-JSON");
    return json;
  }

  function downUrl(bytes) {
    return DATA.speed.down.replace("{bytes}", String(bytes));
  }

  async function pingMeasure(ctx) {
    var cfg = DATA.speed;
    var samples = [];
    for (var i = 0; i < cfg.pingSamples; i++) {
      var t0 = now();
      var r = await fetchText(ctx, cfg.ping, cfg.pingTimeoutMs);
      if (!r.ok) throw new Error("ping HTTP " + r.status);
      samples.push(now() - t0);
    }
    var use = samples.length > 1 ? samples.slice(1) : samples.slice();
    var sorted = use.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    var median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    // Jitter robusto: mediana das variações absolutas entre amostras consecutivas
    // (uma amostra isolada lenta por DNS/TLS não domina o resultado).
    var deltas = [];
    for (var j = 1; j < use.length; j++) deltas.push(Math.abs(use[j] - use[j - 1]));
    deltas.sort(function (a, b) { return a - b; });
    var jitter = 0;
    if (deltas.length) {
      var dj = Math.floor(deltas.length / 2);
      jitter = deltas.length % 2 ? deltas[dj] : (deltas[dj - 1] + deltas[dj]) / 2;
    }
    return { median: median, min: sorted[0], jitter: jitter, samples: use };
  }

  async function downloadMeasure(ctx, url, timeoutMs, onProgress) {
    if (!ctx.alive) throw new Error("sessão encerrada");
    var ctl = new AbortController();
    ctx.ctl.add(ctl);
    var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeoutMs || 60000);
    var t0 = 0;
    var reader = null;
    try {
      var res = await fetch(url, { signal: ctl.signal, cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      // O cronômetro começa depois dos headers: TTFB e handshake não entram no Mbps.
      // Em link rápido (700 Mbps) 5 MB trafegam em ~60 ms; 2 s de TTFB jogariam o resultado para ~14 Mbps.
      t0 = now();
      var lengthHeader = Number(res.headers.get("content-length")) || 0;
      var bytes = 0;
      if (res.body && typeof res.body.getReader === "function") {
        reader = res.body.getReader();
        for (;;) {
          var step = await reader.read();
          if (step.done) { reader.releaseLock && reader.releaseLock(); reader = null; break; }
          if (step.value) bytes += step.value.byteLength || 0;
          if (onProgress) onProgress(bytes, lengthHeader);
        }
      } else {
        var buf = await res.arrayBuffer();
        bytes = buf.byteLength;
        buf = null;
        if (onProgress) onProgress(bytes, bytes);
      }
      var sec = Math.max((now() - t0) / 1000, 0.0001);
      if (bytes <= 0) throw new Error("resposta vazia");
      return { bytes: bytes, seconds: sec, mbps: (bytes * 8 / sec) / 1e6 };
    } finally {
      clearTimeout(timer);
      // Stream interrompido (timeout/abort/erro): cancela o reader para soltar o buffer retido no renderer.
      if (reader) {
        try { reader.cancel(); } catch (e) {}
        try { reader.releaseLock && reader.releaseLock(); } catch (e) {}
        reader = null;
      }
      ctx.ctl.delete(ctl);
    }
  }

  async function uploadMeasure(ctx, url, bytes, timeoutMs) {
    if (!ctx.alive) throw new Error("sessão encerrada");
    var ctl = new AbortController();
    ctx.ctl.add(ctl);
    var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeoutMs || 90000);
    var payload = new Uint8Array(bytes);
    // Preenchimento determinístico evita qualquer otimização de compressão intermediária.
    for (var i = 0; i < bytes; i += 4096) payload[i] = (i / 4096) & 0xff;
    var t0 = now();
    var res = null;
    try {
      res = await fetch(url, {
        method: "POST",
        body: payload,
        headers: { "content-type": "application/octet-stream" },
        signal: ctl.signal,
        cache: "no-store"
      });
      await res.text();
      if (!res.ok) throw new Error("HTTP " + res.status);
      var sec = Math.max((now() - t0) / 1000, 0.0001);
      return { bytes: bytes, seconds: sec, mbps: (bytes * 8 / sec) / 1e6 };
    } finally {
      clearTimeout(timer);
      // Erro/abort antes de consumir a resposta: cancela o body e solta o buffer de até 25 MB.
      if (res && res.body && !res.bodyUsed) {
        try { res.body.cancel(); } catch (e) {}
      }
      payload = null;
      res = null;
      ctx.ctl.delete(ctl);
    }
  }

  function pickDownSize(warmupMbps, sizes) {
    var pick = sizes[0];
    if (warmupMbps >= 250) pick = 50000000;
    else if (warmupMbps >= 100) pick = 25000000;
    else if (warmupMbps >= 30) pick = 10000000;
    else pick = 5000000;
    return sizes.indexOf(pick) >= 0 ? pick : sizes[Math.min(sizes.length - 1, Math.max(0, sizes.indexOf(5000000)))];
  }

  function pickUpSize(warmupMbps, sizes) {
    var pick;
    if (warmupMbps >= 100) pick = 25000000;
    else if (warmupMbps >= 40) pick = 10000000;
    else if (warmupMbps >= 10) pick = 5000000;
    else pick = 2000000;
    return sizes.indexOf(pick) >= 0 ? pick : sizes[0];
  }

  async function measureSpeed(ctx) {
    var s = model.speed;
    if (s.status === "running") return;
    var cfg = DATA.speed;
    model.speed = emptySpeed();
    s = model.speed;
    s.status = "running";
    var lastPaint = 0;
    function hook(force) {
      var t = now();
      if (!force && t - lastPaint < 70) return;
      lastPaint = t;
      paint();
    }
    s.stage = "ping";
    s.progressText = "Medindo latência (" + cfg.pingSamples + " amostras)…";
    hook(true);
    try {
      var ping = await pingMeasure(ctx);
      s.ping = ping.median;
      s.jitter = ping.jitter;
      s.pingMin = ping.min;
      hook(true);

      s.stage = "warmup-down";
      s.indeterminate = false;
      s.progress = 0;
      s.progressText = "Amostra inicial de download (" + fmtMB(cfg.downWarmupBytes) + ")…";
      hook(true);
      function downWarmProgress(got) {
        s.progress = Math.min(1, got / cfg.downWarmupBytes);
        s.progressText = "Amostra inicial de download " + fmtMB(got) + " / " + fmtMB(cfg.downWarmupBytes);
        hook();
      }
      var warmDown = await downloadMeasure(ctx, downUrl(cfg.downWarmupBytes), cfg.downTimeoutMs, downWarmProgress);
      // Em link rápido a amostra de 5 MB dura ~60 ms: um engasgo transitório de retransmissão a derruba.
      // Repete uma vez e fica com a melhor amostra antes de escolher o tamanho oficial.
      if (warmDown.mbps < 80) {
        await delay(200);
        if (!ctx.alive) throw new Error("sessão encerrada");
        s.progress = 0;
        s.progressText = "Amostra inicial de download (repetindo)…";
        hook(true);
        var warmDown2 = await downloadMeasure(ctx, downUrl(cfg.downWarmupBytes), cfg.downTimeoutMs, downWarmProgress);
        if (warmDown2.mbps > warmDown.mbps) warmDown = warmDown2;
      }
      hook(true);

      var downSize = pickDownSize(warmDown.mbps, cfg.downSizesBytes);
      s.stage = "download";
      s.progress = 0;
      s.progressText = "Baixando " + fmtMB(downSize) + "…";
      hook(true);
      function downProgress(got) {
        s.progress = Math.min(1, got / downSize);
        s.progressText = "Baixando " + fmtMB(got) + " / " + fmtMB(downSize);
        hook();
      }
      var down = await downloadMeasure(ctx, downUrl(downSize), cfg.downTimeoutMs, downProgress);
      // Oficial baixa (pico/retransmissão no meio da transferência, mesmo com a inicial já lenta): repete e fica com a melhor.
      if (down.mbps < Math.max(80, warmDown.mbps * 0.6)) {
        await delay(200);
        if (!ctx.alive) throw new Error("sessão encerrada");
        s.progress = 0;
        s.progressText = "Baixando de novo (amostra " + fmtMB(downSize) + ")…";
        hook(true);
        var down2 = await downloadMeasure(ctx, downUrl(downSize), cfg.downTimeoutMs, downProgress);
        if (down2.mbps > down.mbps) down = down2;
      }
      s.down = { mbps: down.mbps, bytes: down.bytes, seconds: down.seconds, size: downSize };
      s.progress = 1;
      hook(true);

      s.stage = "warmup-up";
      s.indeterminate = true;
      s.progress = 0.5;
      s.progressText = "Amostra inicial de upload (" + fmtMB(cfg.upWarmupBytes) + ")…";
      hook(true);
      var warmUp = await uploadMeasure(ctx, cfg.up, cfg.upWarmupBytes, cfg.upTimeoutMs);
      if (warmUp.mbps < 20) {
        await delay(200);
        if (!ctx.alive) throw new Error("sessão encerrada");
        s.progressText = "Amostra inicial de upload (repetindo)…";
        hook(true);
        var warmUp2 = await uploadMeasure(ctx, cfg.up, cfg.upWarmupBytes, cfg.upTimeoutMs);
        if (warmUp2.mbps > warmUp.mbps) warmUp = warmUp2;
      }
      hook(true);

      var upSize = pickUpSize(warmUp.mbps, cfg.upSizesBytes);
      s.stage = "upload";
      s.indeterminate = true;
      s.progressText = "Enviando " + fmtMB(upSize) + "…";
      hook(true);
      var up = await uploadMeasure(ctx, cfg.up, upSize, cfg.upTimeoutMs);
      if (up.mbps < Math.max(20, warmUp.mbps * 0.6)) {
        await delay(200);
        if (!ctx.alive) throw new Error("sessão encerrada");
        s.progressText = "Enviando de novo (amostra " + fmtMB(upSize) + ")…";
        hook(true);
        var up2 = await uploadMeasure(ctx, cfg.up, upSize, cfg.upTimeoutMs);
        if (up2.mbps > up.mbps) up = up2;
      }
      s.up = { mbps: up.mbps, bytes: up.bytes, seconds: up.seconds, size: upSize };
      s.progress = 1;
      s.stage = "done";
      s.indeterminate = false;
      s.progressText = "Concluído — " + fmtMB(downSize) + " de download, " + fmtMB(upSize) + " de upload";
      s.status = "done";
      hook(true);
      saveLastRun();
      notify("Teste de velocidade concluído: " + fmtMbps(s.down.mbps) + " Mbps ↓ / " + fmtMbps(s.up.mbps) + " Mbps ↑");
    } catch (err) {
      if (!ctx.alive) { s.status = "idle"; s.stage = ""; paint(); return; }
      var failedStage = s.stage || "speed";
      s.status = "error";
      s.stage = "";
      s.indeterminate = false;
      s.error = "Falha na etapa '" + failedStage + "': " + errText(err);
      paint();
    }
  }

  async function runPool(items, limit, worker) {
    var results = new Array(items.length);
    var next = 0;
    async function lane() {
      while (next < items.length) {
        var idx = next++;
        results[idx] = await worker(items[idx], idx);
      }
    }
    var lanes = [];
    var n = Math.min(Math.max(1, limit), items.length);
    for (var i = 0; i < n; i++) lanes.push(lane());
    await Promise.all(lanes);
    return results;
  }

  async function probePort(ctx, item, timeoutMs) {
    if (!ctx.alive) return { port: item.port, proto: item.proto, label: item.label, state: "cancelado", ms: 0, detail: "sessão encerrada" };
    var ctl = new AbortController();
    ctx.ctl.add(ctl);
    var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeoutMs);
    var t0 = now();
    var base = { port: item.port, proto: item.proto, label: item.label };
    try {
      var res = await fetch("http://" + DATA.portProbe.host + ":" + item.port + "/", {
        mode: "no-cors",
        cache: "no-store",
        redirect: "manual",
        signal: ctl.signal
      });
      return Object.assign(base, {
        state: "aberto", ms: Math.round(now() - t0),
        detail: "resposta HTTP opaca (" + (res && res.type ? res.type : "opaque") + ")"
      });
    } catch (err) {
      var ms = Math.round(now() - t0);
      if (err && err.name === "AbortError") {
        return Object.assign(base, {
          state: "sem-resposta", ms: ms,
          detail: "timeout de " + timeoutMs + " ms — possível SOCKS puro ou porta filtrada"
        });
      }
      return Object.assign(base, {
        state: "fechado", ms: ms,
        detail: (err && err.message) ? String(err.message) : "conexão recusada"
      });
    } finally {
      clearTimeout(timer);
      ctx.ctl.delete(ctl);
    }
  }

  async function fetchProxyFlags(ctx, timeoutMs) {
    var r = await fetchText(ctx, DATA.proxyFlags.url, timeoutMs || 8000);
    var json = parseJson(r.text);
    if (!json) throw new Error("HTTP " + r.status + " sem JSON");
    if (json.status === "fail") throw new Error(json.message || "serviço recusou a consulta");
    if (!r.ok) throw new Error("HTTP " + r.status);
    return json;
  }

  async function measureProxy(ctx) {
    var p = model.proxy;
    if (p.status === "running") return;
    model.proxy = emptyProxy();
    p = model.proxy;
    p.status = "running";
    p.progressText = "Sondando " + p.totalPorts + " portas em " + DATA.portProbe.host + "…";
    paint();
    var ports = [];
    var done = 0;
    var poolError = "";
    var flagsPromise = fetchProxyFlags(ctx).then(function (flags) {
      p.flags = flags;
      paint();
      return null;
    }).catch(function (err) {
      if (!ctx.alive) return null;
      p.flagsError = errText(err);
      paint();
      return null;
    });
    try {
      ports = await runPool(DATA.portProbe.ports, DATA.portProbe.concurrency || 6, async function (item) {
        var r = await probePort(ctx, item, DATA.portProbe.timeoutMs || 1200);
        if (!ctx.alive) return r;
        p.ports = ports.concat([r]).sort(function (a, b) { return a.port - b.port; });
        done += 1;
        p.scanned = done;
        p.progress = done / p.totalPorts;
        p.progressText = "Sondadas " + done + " de " + p.totalPorts + " portas…";
        paint();
        return r;
      });
    } catch (err) {
      poolError = errText(err);
    }
    await flagsPromise;
    if (!ctx.alive) { p.status = "idle"; paint(); return; }
    p.ports = ports.filter(function (x) { return x.state !== "cancelado"; }).sort(function (a, b) { return a.port - b.port; });
    p.progress = 1;
    p.status = poolError ? "error" : "done";
    p.error = poolError;
    var open = p.ports.filter(function (x) { return x.state === "aberto"; });
    var pending = p.ports.filter(function (x) { return x.state === "sem-resposta"; });
    p.progressText = "Scan concluído: " + open.length + " aberta(s) HTTP, " + pending.length + " sem resposta";
    paint();
    saveLastRun();
    notify("Scan de proxies concluído: " + open.length + " porta(s) aberta(s)");
  }

  function extractIdentity(src, text) {
    if (src.kind === "trace") {
      var trace = parseTrace(text);
      return { ip: trace.ip || "", country: trace.loc || "", city: "", org: trace.colo ? ("colo " + trace.colo) : "", colo: trace.colo || "", raw: trace };
    }
    var j = parseJson(text);
    if (!j) return { ip: "", country: "", city: "", org: "", raw: null };
    if (src.id === "ipinfo") return { ip: j.ip || "", country: j.country || "", city: j.city || "", org: j.org || "", raw: j };
    if (src.id === "ipapiis") return { ip: j.ip || "", country: j.country || "", city: j.city || "", org: j.asn || j.company || "", raw: j };
    if (src.id === "ipwho") {
      var conn = j.connection || {};
      return { ip: j.ip || "", country: j.country || "", countryCode: j.country_code || "", city: j.city || "", org: conn.isp || conn.org || "", raw: j };
    }
    return { ip: j.ip || "", country: j.country || "", city: j.city || "", org: j.aso || j.asn || "", raw: j };
  }

  async function fetchIdentity(ctx, src) {
    try {
      var r = await fetchText(ctx, src.url, 12000);
      if (!r.ok) throw new Error("HTTP " + r.status);
      var info = extractIdentity(src, r.text);
      if (!info.ip) throw new Error("IP ausente na resposta");
      return { id: src.id, label: src.label, ok: true, ip: info.ip, country: info.country, countryCode: info.countryCode || "", city: info.city, org: info.org, raw: info.raw };
    } catch (err) {
      return { id: src.id, label: src.label, ok: false, ip: "", error: errText(err) };
    }
  }

  function normalizeCandidate(c) {
    var ip = "";
    var type = "";
    if (c && typeof c.address === "string" && c.address) ip = c.address;
    if (c && typeof c.type === "string" && c.type) type = c.type;
    if (!ip || !type) {
      var raw = (c && c.candidate) || "";
      var m = /candidate:\S+ \d+ \S+ \d+ (\S+) \d+ typ (\S+)/.exec(raw);
      if (m) {
        if (!ip) ip = m[1];
        if (!type) type = m[2];
      }
    }
    if (!ip) return null;
    var mdns = /\.local$/i.test(ip);
    return {
      ip: ip,
      type: type || "desconhecido",
      mdns: mdns,
      private: mdns || isPrivateIp(ip)
    };
  }

  function collectWebRtc(ctx) {
    return new Promise(function (resolve) {
      if (typeof RTCPeerConnection === "undefined") {
        resolve({ supported: false, candidates: [], publicIps: [], error: "RTCPeerConnection indisponível" });
        return;
      }
      var cfg = DATA.webrtc;
      var pc = null;
      try {
        pc = new RTCPeerConnection({ iceServers: cfg.iceServers });
      } catch (e) {
        resolve({ supported: false, candidates: [], publicIps: [], error: String((e && e.message) || e) });
        return;
      }
      var found = {};
      var done = false;
      var entry = null;
      var timer = setTimeout(finish, cfg.timeoutMs || 6000);
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (entry) ctx.ctl.delete(entry);
        // Solta o PeerConnection e todos os handlers para não reter sockets ICE nem closures.
        try {
          pc.onicecandidate = null;
          pc.ondatachannel = null;
          pc.oniceconnectionstatechange = null;
          pc.onconnectionstatechange = null;
          pc.close();
        } catch (e) {}
        pc = null;
        var list = Object.keys(found).map(function (k) { return found[k]; });
        var publics = [];
        list.forEach(function (c) {
          if (!c.private && !c.mdns && publics.indexOf(c.ip) < 0) publics.push(c.ip);
        });
        resolve({ supported: true, candidates: list, publicIps: publics });
      }
      pc.onicecandidate = function (ev) {
        if (!ev.candidate) { finish(); return; }
        var cand = normalizeCandidate(ev.candidate);
        if (cand) found[cand.ip + "|" + cand.type] = cand;
      };
      try {
        pc.createDataChannel("knd");
        pc.createOffer().then(function (offer) {
          if (done || !pc) return null;
          return pc.setLocalDescription(offer);
        }).catch(function () { finish(); });
      } catch (e) {
        finish();
      }
      entry = { abort: finish };
      ctx.ctl.add(entry);
    });
  }

  var STRONG_PROXY_HEADERS = [
    "via", "x-forwarded-for", "forwarded", "x-real-ip", "proxy-connection",
    "x-proxy-id", "x-bluecoat-via", "true-client-ip", "x-client-ip",
    "x-cluster-client-ip", "x-varnish", "x-cache", "x-cache-lookup"
  ];

  function scanHeaders(headers) {
    var hits = [];
    if (!headers || typeof headers !== "object") return hits;
    for (var key in headers) {
      if (!Object.prototype.hasOwnProperty.call(headers, key)) continue;
      var lower = String(key).toLowerCase();
      if (STRONG_PROXY_HEADERS.indexOf(lower) >= 0) {
        hits.push({ name: key, value: String(headers[key]) });
      }
    }
    return hits;
  }

  function dnsCountry(geo) {
    if (!geo) return "";
    var idx = String(geo).indexOf(" - ");
    return idx > 0 ? String(geo).slice(0, idx).trim() : String(geo).trim();
  }

  function readMemory() {
    try {
      var pm = (typeof performance !== "undefined") ? performance.memory : null;
      if (!pm || typeof pm.usedJSHeapSize !== "number" || !isFinite(pm.usedJSHeapSize)) return null;
      return {
        used: pm.usedJSHeapSize,
        total: typeof pm.totalJSHeapSize === "number" ? pm.totalJSHeapSize : 0,
        limit: typeof pm.jsHeapSizeLimit === "number" ? pm.jsHeapSizeLimit : 0
      };
    } catch (e) {
      return null;
    }
  }

  async function measureLeak(ctx) {
    var l = model.leak;
    if (l.status === "running") return;
    model.leak = emptyLeak();
    l = model.leak;
    l.status = "running";
    paint();
    try {
      var identityPromise = Promise.all(DATA.identity.map(function (src) { return fetchIdentity(ctx, src); }));
      var v4Promise = fetchJson(ctx, DATA.ipv4.url, 10000).then(function (j) { return { ip: j.ip || "", raw: j }; }).catch(function (err) { return { ip: "", error: errText(err) }; });
      var v6Promise = fetchJson(ctx, DATA.ipv6.url, 10000).then(function (j) { return { ip: j.ip || "", raw: j }; }).catch(function (err) { return { ip: "", error: errText(err) }; });
      var dnsPromise = fetchJson(ctx, DATA.dns.url, 10000).then(function (j) {
        var d = j && j.dns ? j.dns : {};
        return { ip: d.ip || "", geo: d.geo || "" };
      }).catch(function (err) { return { ip: "", geo: "", error: errText(err) }; });
      var headersPromise = fetchJson(ctx, DATA.headers.url, 10000).then(function (j) {
        return { headers: (j && j.headers) || null };
      }).catch(function (err) { return { headers: null, error: errText(err) }; });
      var flagsPromise = (model.proxy.flags ? Promise.resolve(model.proxy.flags) : fetchProxyFlags(ctx, 8000).then(function (f) {
        if (ctx.alive) { model.proxy.flags = f; }
        return f;
      }).catch(function (err) {
        return { __error: errText(err) };
      }));
      var webrtcPromise = collectWebRtc(ctx);

      var results = await Promise.all([identityPromise, v4Promise, v6Promise, dnsPromise, headersPromise, flagsPromise, webrtcPromise]);
      if (!ctx.alive) { l.status = "idle"; paint(); return; }
      var identity = results[0];
      l.identity = identity;
      l.ipv4 = results[1];
      l.ipv6 = results[2];
      l.dns = results[3];
      l.headers = results[4].headers;
      l.headerError = results[4].error || "";
      l.proxyFlags = results[5] && results[5].__error ? null : results[5];
      l.proxyFlagsError = results[5] && results[5].__error ? results[5].__error : "";
      l.webrtc = results[6];
      l.headerHits = scanHeaders(l.headers);
      var memPrev = model.lastMemory;
      var memNow = readMemory();
      if (memNow) model.lastMemory = memNow;
      l.memory = memNow ? {
        used: memNow.used, total: memNow.total, limit: memNow.limit,
        prev: memPrev ? memPrev.used : null
      } : null;
      l.updatedAt = Date.now();
      l.checks = buildLeakChecks(l);
      l.status = "done";
      paint();
      saveLastRun();
      var bad = l.checks.filter(function (c) { return c.state === "bad"; }).length;
      var warn = l.checks.filter(function (c) { return c.state === "warn"; }).length;
      notify("Verificação de vazamentos concluída: " + bad + " alerta(s), " + warn + " atenção");
    } catch (err) {
      if (!ctx.alive) { l.status = "idle"; paint(); return; }
      l.status = "error";
      l.error = errText(err);
      paint();
    }
  }

  function splitByFamily(identity) {
    var v4 = [];
    var v6 = [];
    identity.forEach(function (item) {
      if (!item.ok || !item.ip) return;
      var ip = normalizeIp(item.ip);
      if (isV6(ip)) v6.push(ip); else v4.push(ip);
    });
    return { v4: unique(v4), v6: unique(v6) };
  }

  function buildLeakChecks(l) {
    var checks = [];
    var fam = splitByFamily(l.identity);
    var allHttp = unique(fam.v4.concat(fam.v6));
    var clientCountry = "";
    var clientCountryCode = "";
    l.identity.forEach(function (item) {
      if (!clientCountry && item.ok && item.country && item.country.length > 2) clientCountry = item.country;
      if (!clientCountryCode && item.ok && item.countryCode) clientCountryCode = item.countryCode;
    });

    // 1. Consistência IPv4
    if (fam.v4.length === 0) {
      checks.push({ id: "ipv4", title: "IP público IPv4", state: "warn", summary: "nenhum serviço retornou IPv4", detail: "Pode indicar rede somente IPv6 ou bloqueio dos serviços IPv4." });
    } else if (fam.v4.length === 1) {
      checks.push({ id: "ipv4", title: "IP público IPv4", state: "ok", summary: fam.v4[0], detail: "Todos os serviços IPv4 concordam: " + fam.v4[0] });
    } else {
      checks.push({ id: "ipv4", title: "IP público IPv4", state: "bad", summary: "divergência: " + fam.v4.join(" vs "), detail: "Serviços retornaram IPs IPv4 diferentes — possível proxy/PAC por domínio ou split tunneling." });
    }

    // 2. Consistência IPv6
    if (fam.v6.length === 0) {
      checks.push({ id: "ipv6", title: "IP público IPv6", state: "info", summary: "sem IPv6", detail: "Nenhum serviço respondeu com IPv6; tráfego sai só por IPv4." });
    } else if (fam.v6.length === 1) {
      checks.push({ id: "ipv6", title: "IP público IPv6", state: "ok", summary: fam.v6[0], detail: "Serviços IPv6 concordam: " + fam.v6[0] });
    } else {
      checks.push({ id: "ipv6", title: "IP público IPv6", state: "bad", summary: "divergência: " + fam.v6.join(" vs "), detail: "Serviços retornaram IPs IPv6 diferentes." });
    }

    // 3. IPv4 dedicado (4.ident.me) vs conjunto HTTP
    if (l.ipv4 && l.ipv4.ip) {
      var ip4 = normalizeIp(l.ipv4.ip);
      var inSet4 = fam.v4.indexOf(ip4) >= 0;
      checks.push({
        id: "ipv4-origin", title: "Origem IPv4 (4.ident.me)",
        state: inSet4 || fam.v4.length === 0 ? "ok" : "warn",
        summary: ip4 + (inSet4 || fam.v4.length === 0 ? " (confere)" : " (difere)"),
        detail: fam.v4.length === 0 ? "Sem comparação: os demais serviços não retornaram IPv4." : (inSet4 ? "Igual ao IPv4 das consultas HTTPS." : "Diferente dos demais serviços IPv4 (" + fam.v4.join(", ") + ") — possível rota/proxy dedicado para 4.ident.me.")
      });
    } else {
      checks.push({ id: "ipv4-origin", title: "Origem IPv4 (4.ident.me)", state: "info", summary: "não respondeu", detail: (l.ipv4 && l.ipv4.error) || "Sem resposta." });
    }

    // 4. IPv6 dedicado (6.ident.me)
    if (l.ipv6 && l.ipv6.ip) {
      var ip6 = normalizeIp(l.ipv6.ip);
      var inSet6 = fam.v6.indexOf(ip6) >= 0;
      checks.push({
        id: "ipv6-origin", title: "Origem IPv6 (6.ident.me)",
        state: inSet6 || fam.v6.length === 0 ? "ok" : "warn",
        summary: ip6 + (inSet6 || fam.v6.length === 0 ? " (confere)" : " (difere)"),
        detail: fam.v6.length === 0 ? "Há conectividade IPv6 mas os demais serviços não retornaram IPv6." : (inSet6 ? "Igual ao IPv6 das consultas HTTPS." : "Diferente dos demais serviços IPv6 (" + fam.v6.join(", ") + ").")
      });
    } else {
      checks.push({ id: "ipv6-origin", title: "Origem IPv6 (6.ident.me)", state: "info", summary: "sem conectividade IPv6", detail: (l.ipv6 && l.ipv6.error) || "O host não completou a requisição IPv6." });
    }

    // 5. WebRTC x IP HTTP
    var wt = l.webrtc;
    if (!wt || !wt.supported) {
      checks.push({ id: "webrtc", title: "WebRTC (STUN)", state: "info", summary: "não disponível", detail: (wt && wt.error) || "RTCPeerConnection indisponível neste host." });
    } else {
      var pub = wt.publicIps || [];
      var leaked = pub.filter(function (ip) { return allHttp.indexOf(normalizeIp(ip)) < 0; });
      if (pub.length === 0) {
        checks.push({ id: "webrtc", title: "WebRTC (STUN)", state: "info", summary: "nenhum IP público coletado", detail: "STUN não retornou candidatos públicos em " + ((DATA.webrtc.timeoutMs || 6000) / 1000) + "s (bloqueado ou sem rede) — sem evidência de vazamento por WebRTC." });
      } else if (leaked.length === 0) {
        checks.push({ id: "webrtc", title: "WebRTC (STUN)", state: "ok", summary: "expõe apenas " + pub.join(", "), detail: "IP(s) público(s) dos candidatos ICE coincidem com o IP das consultas HTTP." });
      } else {
        checks.push({ id: "webrtc", title: "WebRTC (STUN)", state: "bad", summary: "expõe " + leaked.join(", "), detail: "IP público do WebRTC diferente do IP HTTP (" + allHttp.join(", ") + ") — vazamento de IP real ou rota VPN/proxy inconsistente." });
      }
    }

    // 6. DNS
    if (l.dns && l.dns.ip) {
      var dnsC = dnsCountry(l.dns.geo);
      var mismatch = false;
      if (dnsC && clientCountry) mismatch = dnsC.toLowerCase() !== clientCountry.toLowerCase();
      checks.push({
        id: "dns", title: "Resolvedor DNS", state: mismatch ? "warn" : "ok",
        summary: l.dns.ip + (l.dns.geo ? " — " + l.dns.geo : ""),
        detail: l.dns.error ? l.dns.error : (mismatch
          ? "O resolvedor está localizado em '" + dnsC + "' e o seu IP em '" + clientCountry + "' — possível DNS de outra região (checar vazamento de DNS)."
          : "Consultado via edns.ip-api.com (resolver que atendeu a consulta DNS). Não há divergência de país detectada.")
      });
    } else {
      checks.push({ id: "dns", title: "Resolvedor DNS", state: "info", summary: "não respondeu", detail: (l.dns && l.dns.error) || "Sem resposta do edns.ip-api.com." });
    }

    // 7. Headers
    if (!l.headers) {
      checks.push({ id: "headers", title: "Headers HTTP", state: "info", summary: "não foi possível ler", detail: l.headerError || "httpbin.org/headers não respondeu." });
    } else if (l.headerHits.length === 0) {
      checks.push({ id: "headers", title: "Headers HTTP", state: "ok", summary: "nenhum header de proxy/encaminhamento", detail: "httpbin.org/headers não viu Via, X-Forwarded-For, Forwarded, X-Real-Ip, Proxy-Connection nem similares." });
    } else {
      checks.push({
        id: "headers", title: "Headers HTTP", state: "warn",
        summary: l.headerHits.map(function (h) { return h.name; }).join(", "),
        detail: "Headers que indicam proxy reverso/encaminhamento: " + l.headerHits.map(function (h) { return h.name + ": " + h.value; }).join(" | ")
      });
    }

    // 8. Flags de proxy/hosting/mobile (ip-api.com)
    if (l.proxyFlags) {
      var f = l.proxyFlags;
      var bits = [];
      if (f.proxy) bits.push("proxy=true");
      if (f.hosting) bits.push("hosting=true");
      if (f.mobile) bits.push("mobile=true");
      var state = "ok";
      if (f.proxy) state = "warn";
      else if (f.hosting) state = "warn";
      checks.push({
        id: "flags", title: "Flags de proxy (ip-api.com)", state: state,
        summary: bits.length ? bits.join(" · ") : "proxy=false · hosting=false · mobile=" + String(!!f.mobile),
        detail: "IP: " + (f.query || "?") + " · " + (f.isp || "?") + (f.as ? " · " + f.as : "") + (f.country ? " · " + f.city + "/" + f.country : "")
      });
    } else {
      checks.push({ id: "flags", title: "Flags de proxy (ip-api.com)", state: "info", summary: "indisponível", detail: l.proxyFlagsError || "Consulta HTTP bloqueada ou sem resposta." });
    }

    // 9. Memória JS do renderer (performance.memory no Chromium/Electron)
    if (!l.memory) {
      checks.push({
        id: "memory", title: "Memória JS do renderer", state: "info",
        summary: "não medida",
        detail: "performance.memory indisponível neste host; sem leitura de heap."
      });
    } else {
      var mm = l.memory;
      var pct = mm.limit > 0 ? mm.used / mm.limit : 0;
      var delta = mm.prev != null ? mm.used - mm.prev : null;
      var memState = "ok";
      if (pct >= 0.85 || mm.used >= 1024 * 1024 * 1024 || (delta != null && delta >= 200 * 1000 * 1000)) memState = "bad";
      else if (pct >= 0.7 || mm.used >= 512 * 1000 * 1000 || (delta != null && delta >= 64 * 1000 * 1000)) memState = "warn";
      var memSummary = fmtMB(mm.used) + (mm.limit > 0 ? " de " + fmtMB(mm.limit) + " (" + Math.round(pct * 100) + "%)" : "");
      if (delta != null) memSummary += " · variação " + (delta >= 0 ? "+" : "-") + fmtMB(Math.abs(delta));
      var memDetail = memState === "ok"
        ? "Heap JS do renderer dentro do esperado; cada nova verificação compara com a leitura anterior."
        : "Possível vazamento de memória no renderer: uso acima de 70% do limite, acima de 512 MB ou crescimento de 64 MB ou mais desde a verificação anterior (listeners, streams ou buffers de upload/download retidos).";
      checks.push({ id: "memory", title: "Memória JS do renderer", state: memState, summary: memSummary, detail: memDetail });
    }

    return checks;
  }

  // ---------------------------------------------------------------------------
  // Remediação: possíveis correções e o que fazer para cada alerta/atenção.
  // ---------------------------------------------------------------------------
  function remediationFor(check, l) {
    if (!check || (check.state !== "bad" && check.state !== "warn")) return null;
    var id = check.id;
    if (id === "ipv4" || id === "ipv6") {
      var fam = id === "ipv4" ? "IPv4" : "IPv6";
      if (check.state === "warn") {
        return {
          fixes: [
            "Nenhum serviço retornou " + fam + ": confirme se a placa/rede tem " + fam + " ativo e se firewall ou DNS não está bloqueando as consultas.",
            "Redes somente IPv6 (NAT64/DNS64) ou somente IPv4 deixam esta família sem resposta; use uma conexão com a família desejada para completar o diagnóstico."
          ],
          steps: [
            "Teste abrir um site que force " + fam + " fora do Kore.",
            "Ative " + fam + " na interface de rede ou troque de rede e rode \"Verificar vazamentos\" novamente."
          ]
        };
      }
      return id === "ipv4" ? {
        fixes: [
          "Desative extensões, proxy por aplicativo ou PAC que mudem a rota por domínio: todas as consultas precisam sair pelo mesmo caminho.",
          "Se usa VPN/proxy, desligue o split tunneling (modo túnel completo) ou inclua ipwho.is, ipinfo.io, ipapi.is, ident.me, cloudflare.com e 1.1.1.1 na mesma regra de roteamento.",
          "Configure o mesmo proxy no sistema inteiro (HTTP_PROXY/HTTPS_PROXY e proxy do Chromium) e desligue proxies de aplicativos diferentes.",
          "Compare com VPN/proxy desligado para separar roteamento do provedor (CGNAT) de vazamento do túnel."
        ],
        steps: [
          "Feche abas/processos que usem VPN ou proxy diferente e limpe o cache DNS (ipconfig /flushdns).",
          "Ative o modo túnel completo (ou remova a regra split-tunnel) e clique em \"Verificar vazamentos\".",
          "Se a divergência continuar, compare o IP de cada serviço em \"IP público por serviço\" e corrija a regra do serviço isolado."
        ]
      } : {
        fixes: [
          "Se a VPN/proxy cobre só IPv4, o IPv6 escapa fora do túnel: desative IPv6 na placa enquanto usa a VPN ou use um túnel dual-stack real.",
          "Remova extensões/PAC que tratem IPv6 de forma diferente do IPv4 e garanta que o exit node tenha IPv6 próprio.",
          "Reveja rotas IPv6 (netsh interface ipv6 show route) e políticas do cliente VPN para bloquear ou tunelar todo o IPv6."
        ],
        steps: [
          "Veja os IPv6 divergentes em \"IP público por serviço\".",
          "Ative o bloqueio de IPv6 na VPN (ou desative IPv6 na placa) e repita a verificação.",
          "Se precisa de IPv6, configure o túnel dual-stack no mesmo servidor de saída do IPv4."
        ]
      };
    }
    if (id === "ipv4-origin" || id === "ipv6-origin") {
      var fam2 = id === "ipv4-origin" ? "IPv4 (4.ident.me)" : "IPv6 (6.ident.me)";
      return {
        fixes: [
          "Só a origem " + fam2 + " viu outro IP: revise PAC, proxy ou arquivo hosts que trate ident.me de forma diferente dos demais serviços.",
          "Se usa VPN/proxy, inclua ident.me na mesma regra de roteamento dos outros domínios de teste.",
          "Desative proxies por aplicativo que atuem só em parte dos domínios e limpe o cache DNS."
        ],
        steps: [
          "Compare o IP de " + fam2 + " com os demais em \"IP público por serviço\".",
          "Remova a regra específica de ident.me no PAC, proxy ou hosts.",
          "Limpe o cache DNS (ipconfig /flushdns) e repita \"Verificar vazamentos\"."
        ]
      };
    }
    if (id === "webrtc") {
      return {
        fixes: [
          "Desative o WebRTC/STUN fora do proxy: no Chromium/Electron use --force-webrtc-ip-handling-policy=disable_non_proxied_udp (ou a política WebRtcIPHandlingPolicy equivalente).",
          "Bloqueie UDP 3478/3479 e 5349 no firewall (STUN/TURN) ou force o tráfego ICE pelo túnel da VPN.",
          "Feche apps de voz/vídeo (Discord, Teams, Zoom, navegador) que abrem conexões ICE fora do proxy/VPN.",
          "Se precisa de WebRTC, use VPN com túnel UDP completo ou force relay via TURN atrás do proxy."
        ],
        steps: [
          "Anote o IP público do WebRTC (diferente do IP HTTP mostrado em \"WebRTC públicos\").",
          "Feche apps de chamada e aplique a política disable_non_proxied_udp ou o bloqueio de UDP no firewall.",
          "Clique em \"Verificar vazamentos\" e confirme que o WebRTC não expõe IP público distinto do HTTP."
        ]
      };
    }
    if (id === "dns") {
      var dnsGeo = l && l.dns && l.dns.geo ? l.dns.geo : "outro país";
      return {
        fixes: [
          "Aponte o DNS do sistema/túnel para o mesmo país do IP de saída (ex.: DNS da VPN ou 1.1.1.1/8.8.8.8 do país do exit node) em vez do resolvedor atual (" + dnsGeo + ").",
          "Ative proteção contra vazamento de DNS (túnel DNS/DNS leak protection) no cliente VPN e desative DNS over HTTPS de outro país.",
          "Desative extensões ou apps que troquem o resolvedor por baixo do sistema e limpe o cache após a troca."
        ],
        steps: [
          "Veja o resolvedor e o país na linha \"Resolvedor DNS\".",
          "Troque o DNS na placa/túnel e aplique ipconfig /flushdns.",
          "Recarregue o Kore e rode \"Verificar vazamentos\" de novo."
        ]
      };
    }
    if (id === "headers") {
      return {
        fixes: [
          "Headers Via, X-Forwarded-For, Forwarded, X-Real-IP e similares indicam proxy reverso no caminho: remova o proxy transparente ou a extensão que os injeta.",
          "Se usa proxy local (v2rayN, Clash, Privoxy, Squid), configure-o para não encaminhar headers de cliente ou conecte direto.",
          "Em rede corporativa/ISP com proxy obrigatório não há correção local: trate como informativo e use uma VPN de ponta a ponta que termine depois do proxy."
        ],
        steps: [
          "Identifique os headers listados em \"Headers HTTP\" e em \"Detalhes técnicos\".",
          "Desligue o proxy/extensão ou ajuste a configuração e rode \"Verificar vazamentos\".",
          "Se os headers persistirem sem proxy local, confirme com o administrador da rede."
        ]
      };
    }
    if (id === "flags") {
      return {
        fixes: [
          "Se usa VPN/proxy, o ip-api.com está marcando o exit node como proxy/hosting: troque de servidor/exit node ou use uma saída residencial.",
          "Se não usa proxy e aparece hosting=true, pode ser CGNAT ou faixa de datacenter do provedor: confirme ISP e ASN em \"IP público e flags\".",
          "Se proxy=true sem VPN ativa, verifique extensões agressivas, PAC e o proxy do sistema (netsh winhttp show proxy)."
        ],
        steps: [
          "Compare as flags proxy/hosting/mobile com o cenário atual (VPN ligada ou desligada).",
          "Troque o servidor da VPN ou desligue o proxy e repita a verificação.",
          "Se persistir sem proxy, confirme com o provedor se o IP é compartilhado/hospedado."
        ]
      };
    }
    if (id === "memory") {
      return {
        fixes: [
          "Feche o overlay/painel (botão Fechar ou Esc): o plugin aborta requisições em andamento, cancela o reader do stream e solta o buffer de upload.",
          "Recarregue a janela do Kore (Ctrl+R ou a ação de reload do host) para zerar o heap do renderer quando o uso passar de 70% do limite.",
          "Evite disparar vários testes de velocidade em sequência: cada upload aloca um buffer temporário de até 25 MB no renderer.",
          "Desative outros plugins/extensões pesados; se o heap continuar crescendo sem uso, colete Memory > Take snapshot no DevTools do Kore e anexe ao relato."
        ],
        steps: [
          "Feche o overlay (Fechar ou Esc) e aguarde o encerramento das requisições.",
          "Recarregue o Kore (Ctrl+R) e repita \"Verificar vazamentos\".",
          "Compare \"Memória JS\" em \"Detalhes técnicos\"; se o crescimento continuar sem o plugin em uso, desative-o e recarregue para isolar a origem."
        ]
      };
    }
    return {
      fixes: [
        "Reveja o item em " + (check.state === "bad" ? "alerta" : "atenção") + " e confirme a causa em \"Detalhes técnicos\".",
        "Repita a verificação com VPN/proxy desligado para isolar o caminho de rede."
      ],
      steps: [
        "Corrija o item indicado e limpe o cache DNS (ipconfig /flushdns).",
        "Clique em \"Verificar vazamentos\" novamente."
      ]
    };
  }

  function notify(message) {
    try {
      if (sdk && typeof sdk.toast === "function") sdk.toast(message);
    } catch (e) { /* toast é opcional */ }
  }

  // ---------------------------------------------------------------------------
  // UI (DOM construído no container entregue pelo renderer do Kore)
  // ---------------------------------------------------------------------------

  var STATUS_LABEL = { idle: "parado", running: "em execução", done: "concluído", error: "erro" };
  var STATUS_TONE = { idle: "neutral", running: "busy", done: "ok", error: "bad" };
  var TAB_DEFS = [
    { id: "speed", label: "Velocidade" },
    { id: "proxy", label: "Proxies" },
    { id: "leak", label: "Vazamentos" }
  ];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function pill(text, state) {
    var e = el("span", "knd-pill", text);
    if (state) e.setAttribute("data-state", state);
    return e;
  }

  function setPill(p, text, tone) {
    p.textContent = text;
    p.setAttribute("data-state", tone || "neutral");
  }

  function setValue(target, text, unit) {
    target.textContent = text == null || text === "" ? "—" : String(text);
    if (unit && text != null && text !== "" && text !== "—") {
      var small = document.createElement("small");
      small.textContent = unit;
      target.appendChild(small);
    }
  }

  function selectTab(id) {
    if (["speed", "proxy", "leak"].indexOf(id) < 0) return;
    model.tab = id;
    storageSet("pref.tab", id);
    paint();
  }

  function paint() {
    var view = model.view;
    if (!view || !view.mounted) return;
    paintTabs(view);
    paintSpeed(view);
    paintProxy(view);
    paintLeak(view);
    paintFoot(view);
  }

  function paintTabs(view) {
    TAB_DEFS.forEach(function (def) {
      var b = view.refs.tabs[def.id];
      if (b) {
        var active = model.tab === def.id;
        b.setAttribute("aria-selected", active ? "true" : "false");
        b.tabIndex = active ? 0 : -1;
        var badge = b.querySelector(".knd-tab-badge");
        if (badge) {
          var count = "";
          if (def.id === "proxy") {
            var flagged = (model.proxy.ports || []).filter(function (x) { return x.state === "aberto" || x.state === "sem-resposta"; }).length;
            if (flagged > 0) count = String(flagged);
          } else if (def.id === "leak") {
            var issues = (model.leak.checks || []).filter(function (c) { return c.state === "bad" || c.state === "warn"; }).length;
            if (issues > 0) count = String(issues);
          }
          badge.textContent = count;
          badge.hidden = !count;
        }
      }
      var panel = view.refs.panels[def.id];
      if (panel) panel.hidden = model.tab !== def.id;
    });
    var allBtn = view.refs.runAll;
    if (allBtn) {
      allBtn.disabled = anyRunning();
      allBtn.textContent = anyRunning() ? "Executando…" : "Diagnóstico completo";
    }
  }

  function paintSpeed(view) {
    var s = model.speed;
    var r = view.refs.speed;
    r.btn.disabled = s.status === "running";
    r.btn.textContent = s.status === "running" ? "Medindo…" : "Iniciar teste";
    setPill(r.statePill, STATUS_LABEL[s.status] || s.status, STATUS_TONE[s.status] || "neutral");
    if (s.status === "running") {
      r.bar.className = "knd-progress" + (s.indeterminate ? " knd-indeterminate" : "");
      r.fill.style.width = s.indeterminate ? "" : Math.round((s.progress || 0) * 100) + "%";
      r.progText.textContent = s.progressText || "Medindo…";
      r.progPct.textContent = s.indeterminate ? "" : Math.round((s.progress || 0) * 100) + "%";
    } else {
      r.bar.className = "knd-progress";
      r.fill.style.width = s.status === "done" ? "100%" : "0%";
      r.progText.textContent = s.status === "done" ? (s.progressText || "Concluído.") : (s.status === "error" ? "O teste parou antes do fim." : "Pronto para medir.");
      r.progPct.textContent = s.status === "done" ? "100%" : "";
    }
    r.errBox.hidden = !s.error;
    r.errBox.textContent = s.error || "";
    setValue(r.stats.ping.value, s.ping == null ? "—" : fmtMs(s.ping), "ms");
    r.stats.ping.detail.textContent = s.pingMin == null ? "8 amostras após descartar a 1ª" : "mínima " + fmtMs(s.pingMin) + " ms";
    setValue(r.stats.jitter.value, s.jitter == null ? "—" : fmtMs(s.jitter), "ms");
    r.stats.jitter.detail.textContent = s.jitter == null ? "variação entre amostras" : "mediana das variações entre amostras";
    setValue(r.stats.down.value, s.down ? fmtMbps(s.down.mbps) : "—", "Mbps");
    r.stats.down.detail.textContent = s.down ? fmtMB(s.down.bytes) + " em " + s.down.seconds.toFixed(2) + " s" : "Cloudflare /__down";
    setValue(r.stats.up.value, s.up ? fmtMbps(s.up.mbps) : "—", "Mbps");
    r.stats.up.detail.textContent = s.up ? fmtMB(s.up.bytes) + " em " + s.up.seconds.toFixed(2) + " s" : "Cloudflare /__up (POST)";
  }

  function renderPorts(container, ports) {
    container.textContent = "";
    if (!ports || ports.length === 0) {
      container.appendChild(el("div", "knd-empty", "Nenhuma porta sondada ainda. Clique em \"Escanear portas\"."));
      return;
    }
    var stateText = { "aberto": "aberto", "sem-resposta": "sem resposta", "fechado": "fechado", "cancelado": "cancelado" };
    var stateTone = { "aberto": "warn", "sem-resposta": "info", "fechado": "ok", "cancelado": "neutral" };
    ports.forEach(function (item) {
      var row = el("div", "knd-row");
      var main = el("div", "knd-row-main");
      main.appendChild(el("div", "knd-row-title", "127.0.0.1:" + item.port + " · " + item.proto + " · " + item.label));
      var detail = el("div", "knd-row-detail", item.detail + " · " + item.ms + " ms");
      detail.title = item.detail + " · " + item.ms + " ms";
      main.appendChild(detail);
      row.appendChild(main);
      row.appendChild(pill(stateText[item.state] || item.state, stateTone[item.state] || "neutral"));
      container.appendChild(row);
    });
  }

  function renderFlags(container, p) {
    container.textContent = "";
    if (!p.ports.length && !p.flags && !p.flagsError && p.status === "idle") {
      container.appendChild(el("div", "knd-empty", "Rode o scan para consultar as flags de proxy, hosting e mobile do IP público."));
      return;
    }
    if (p.flagsError && !p.flags) {
      var err = el("div", "knd-empty", "Flags indisponíveis: " + p.flagsError);
      err.title = p.flagsError;
      container.appendChild(err);
      return;
    }
    if (!p.flags) {
      container.appendChild(el("div", "knd-empty", p.status === "running" ? "Consultando ip-api.com…" : "Sem dados de flags."));
      return;
    }
    var f = p.flags;
    var dl = el("dl", "knd-kv");
    function add(key, value) {
      dl.appendChild(el("dt", "", key));
      dl.appendChild(el("dd", "", value == null || value === "" ? "—" : String(value)));
    }
    add("IP", f.query);
    add("Local", [f.city, f.regionName, f.country].filter(Boolean).join(", ") + (f.countryCode ? " (" + f.countryCode + ")" : ""));
    add("Provedor", f.isp);
    add("Org", f.org);
    add("ASN", f.as || f.asname);
    container.appendChild(dl);
    var flagsRow = el("div", "knd-row");
    flagsRow.appendChild(el("div", "knd-row-main", ""));
    flagsRow.firstChild.appendChild(el("div", "knd-row-title", "Flags de rota"));
    flagsRow.firstChild.appendChild(el("div", "knd-row-detail", "proxy / hosting / mobile reportados pelo ip-api.com"));
    var pills = el("div", "knd-head-actions");
    pills.appendChild(pill("proxy: " + (f.proxy ? "sim" : "não"), f.proxy ? "warn" : "ok"));
    pills.appendChild(pill("hosting: " + (f.hosting ? "sim" : "não"), f.hosting ? "warn" : "ok"));
    pills.appendChild(pill("mobile: " + (f.mobile ? "sim" : "não"), "info"));
    flagsRow.appendChild(pills);
    container.appendChild(flagsRow);
  }

  function paintProxy(view) {
    var p = model.proxy;
    var r = view.refs.proxy;
    r.btn.disabled = p.status === "running";
    r.btn.textContent = p.status === "running" ? "Sondando…" : "Escanear portas";
    setPill(r.statePill, STATUS_LABEL[p.status] || p.status, STATUS_TONE[p.status] || "neutral");
    if (p.status === "running") {
      r.fill.style.width = Math.round((p.progress || 0) * 100) + "%";
      r.progText.textContent = p.progressText || "Sondando portas…";
      r.progPct.textContent = Math.round((p.progress || 0) * 100) + "%";
    } else {
      r.fill.style.width = p.status === "done" ? "100%" : "0%";
      r.progText.textContent = p.progressText || "Pronto para sondar.";
      r.progPct.textContent = p.status === "done" ? "100%" : "";
    }
    r.errBox.hidden = !p.error;
    r.errBox.textContent = p.error || "";
    var sig = p.status + "|" + p.ports.map(function (x) { return x.port + ":" + x.state; }).join(",");
    if (view.portSig !== sig) {
      view.portSig = sig;
      renderPorts(r.portsList, p.ports);
    }
    var fsig = p.status + "|" + JSON.stringify(p.flags) + "|" + p.flagsError;
    if (view.flagSig !== fsig) {
      view.flagSig = fsig;
      renderFlags(r.flagsBox, p);
    }
  }

  function renderVerdict(container, l) {
    container.textContent = "";
    if (l.status === "running") {
      container.appendChild(el("div", "knd-empty", "Executando verificações: identidade IP, IPv4/IPv6, WebRTC, DNS e headers…"));
      return;
    }
    if (!l.checks || l.checks.length === 0) {
      container.appendChild(el("div", "knd-empty", l.error ? "Verificação falhou: " + l.error : "Nenhuma verificação rodada ainda."));
      return;
    }
    var ok = 0, warn = 0, bad = 0, info = 0;
    l.checks.forEach(function (c) {
      if (c.state === "ok") ok++;
      else if (c.state === "warn") warn++;
      else if (c.state === "bad") bad++;
      else info++;
    });
    var row = el("div", "knd-head-actions");
    row.appendChild(pill(ok + " ok", "ok"));
    row.appendChild(pill(warn + " atenção", warn ? "warn" : "neutral"));
    row.appendChild(pill(bad + " alerta", bad ? "bad" : "neutral"));
    row.appendChild(pill(info + " informativo", "neutral"));
    container.appendChild(row);
    var conclusion = bad > 0
      ? "Foram encontrados indícios de vazamento — veja as linhas em alerta."
      : (warn > 0 ? "Há pontos de atenção; nenhum alerta crítico." : "Nenhum indício de vazamento nas verificações disponíveis.");
    container.appendChild(el("div", "knd-note", conclusion));

    var issues = l.checks.filter(function (c) { return c.state === "bad" || c.state === "warn"; });
    if (issues.length > 0) {
      var plan = el("div", "knd-fix knd-fix-plan");
      plan.appendChild(el("div", "knd-fix-head", "Possíveis correções e o que fazer"));
      var planList = el("ol", "knd-fix-steps");
      issues.forEach(function (c) {
        var rem = remediationFor(c, l);
        if (!rem || !rem.steps.length) return;
        planList.appendChild(el("li", "", c.title + " (" + (c.state === "bad" ? "alerta" : "atenção") + "): " + rem.steps[0]));
      });
      plan.appendChild(planList);
      plan.appendChild(el("div", "knd-note", "Cada linha em atenção/alerta na lista de verificações traz as possíveis correções e todos os passos."));
      container.appendChild(plan);
    }
  }

  function buildRemediationBlock(check, l) {
    var rem = remediationFor(check, l);
    if (!rem) return null;
    var box = el("div", "knd-fix");
    box.setAttribute("data-state", check.state);
    box.appendChild(el("div", "knd-fix-head", "Possíveis correções"));
    var ul = el("ul", "knd-fix-list");
    rem.fixes.forEach(function (f) { ul.appendChild(el("li", "", f)); });
    box.appendChild(ul);
    box.appendChild(el("div", "knd-fix-head", "O que fazer"));
    var ol = el("ol", "knd-fix-steps");
    rem.steps.forEach(function (s) { ol.appendChild(el("li", "", s)); });
    box.appendChild(ol);
    return box;
  }

  function renderChecks(container, checks, l) {
    container.textContent = "";
    if (!checks || checks.length === 0) return;
    var stateText = { ok: "ok", warn: "atenção", bad: "alerta", info: "info" };
    checks.forEach(function (check) {
      var row = el("div", "knd-row");
      var main = el("div", "knd-row-main");
      main.appendChild(el("div", "knd-row-title", check.title));
      var full = check.summary ? check.summary + " — " + check.detail : check.detail;
      var detail = el("div", "knd-row-detail", full);
      detail.title = full;
      main.appendChild(detail);
      var fix = buildRemediationBlock(check, l || {});
      if (fix) main.appendChild(fix);
      row.appendChild(main);
      row.appendChild(pill(stateText[check.state] || check.state, check.state));
      container.appendChild(row);
    });
  }

  function renderIdentity(container, identity) {
    container.textContent = "";
    if (!identity || identity.length === 0) {
      container.appendChild(el("div", "knd-empty", "Consultas de identidade ainda não executadas."));
      return;
    }
    identity.forEach(function (item) {
      var row = el("div", "knd-row");
      var main = el("div", "knd-row-main");
      main.appendChild(el("div", "knd-row-title", item.label));
      var detailText = item.ok
        ? item.ip + (item.country ? " · " + item.country : "") + (item.city ? " · " + item.city : "") + (item.org ? " · " + item.org : "")
        : (item.error || "sem resposta");
      var detail = el("div", "knd-row-detail", detailText);
      detail.title = detailText;
      main.appendChild(detail);
      row.appendChild(main);
      row.appendChild(item.ok ? pill("ok", "ok") : pill("falhou", "warn"));
      container.appendChild(row);
    });
  }

  function renderLeakDetails(container, l) {
    container.textContent = "";
    if (!l.updatedAt && l.status !== "done") {
      container.appendChild(el("div", "knd-empty", "Os detalhes técnicos aparecem depois da verificação."));
      return;
    }
    var dl = el("dl", "knd-kv");
    function add(key, value) {
      dl.appendChild(el("dt", "", key));
      var dd = el("dd", "", value == null || value === "" ? "—" : String(value));
      dd.title = dd.textContent;
      dl.appendChild(dd);
    }
    add("IPv4 (4.ident.me)", l.ipv4 && l.ipv4.ip ? l.ipv4.ip : "indisponível" + (l.ipv4 && l.ipv4.error ? " — " + l.ipv4.error : ""));
    add("IPv6 (6.ident.me)", l.ipv6 && l.ipv6.ip ? l.ipv6.ip : "sem conectividade" + (l.ipv6 && l.ipv6.error ? " — " + l.ipv6.error : ""));
    add("DNS", l.dns && l.dns.ip ? l.dns.ip + (l.dns.geo ? " — " + l.dns.geo : "") : "indisponível" + (l.dns && l.dns.error ? " — " + l.dns.error : ""));
    if (l.webrtc && l.webrtc.supported) {
      var cands = (l.webrtc.candidates || []).map(function (c) {
        return c.ip + " (" + c.type + (c.private ? ", privado/mDNS" : "") + ")";
      });
      add("WebRTC candidatos", cands.length ? cands.join(" · ") : "nenhum candidato ICE coletado");
      add("WebRTC públicos", l.webrtc.publicIps && l.webrtc.publicIps.length ? l.webrtc.publicIps.join(" · ") : "nenhum");
    } else {
      add("WebRTC", "indisponível" + (l.webrtc && l.webrtc.error ? " — " + l.webrtc.error : ""));
    }
    add("Headers suspeitos", l.headers ? (l.headerHits.length ? l.headerHits.map(function (h) { return h.name + ": " + h.value; }).join(" · ") : "nenhum") : "não lidos" + (l.headerError ? " — " + l.headerError : ""));
    if (l.memory) {
      var memText = fmtMB(l.memory.used) + (l.memory.limit > 0 ? " de " + fmtMB(l.memory.limit) + " (" + Math.round((l.memory.used / l.memory.limit) * 100) + "%)" : "");
      if (l.memory.prev != null) {
        var d = l.memory.used - l.memory.prev;
        memText += " · variação " + (d >= 0 ? "+" : "-") + fmtMB(Math.abs(d));
      }
      add("Memória JS", memText);
    } else {
      add("Memória JS", "performance.memory indisponível");
    }
    add("Atualizado", l.updatedAt ? fmtClock(l.updatedAt) : "—");
    container.appendChild(dl);
  }

  function leakSignature(l) {
    var parts = [l.status, String(l.updatedAt || 0), String((l.checks || []).length), String((l.identity || []).length)];
    return parts.join("|");
  }

  function paintLeak(view) {
    var l = model.leak;
    var r = view.refs.leak;
    r.btn.disabled = l.status === "running";
    r.btn.textContent = l.status === "running" ? "Verificando…" : "Verificar vazamentos";
    setPill(r.statePill, STATUS_LABEL[l.status] || l.status, STATUS_TONE[l.status] || "neutral");
    r.errBox.hidden = !l.error;
    r.errBox.textContent = l.error || "";
    var sig = leakSignature(l);
    if (view.leakSig !== sig) {
      view.leakSig = sig;
      renderVerdict(r.verdict, l);
      renderChecks(r.checks, l.checks, l);
      renderIdentity(r.identity, l.identity);
      renderLeakDetails(r.details, l);
    }
  }

  function paintFoot(view) {
    var last = model.lastRun;
    var text = "Último teste salvo: nenhum.";
    if (last && last.at) {
      var bits = [];
      if (last.speed) bits.push("↓ " + last.speed.down + " Mbps / ↑ " + last.speed.up + " Mbps");
      if (last.proxyOpen != null) bits.push(last.proxyOpen + " porta(s) aberta(s)");
      if (last.leak) bits.push(last.leak.bad + " alerta(s) / " + last.leak.warn + " atenção");
      text = "Último teste " + fmtClock(last.at) + (bits.length ? " — " + bits.join(" · ") : "");
    }
    view.refs.footLast.textContent = text;
  }

  function buildSpeedPanel(view) {
    var panel = el("section", "knd-panel");
    panel.id = "knd-panel-speed";
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "knd-tab-speed");

    var card = el("div", "knd-card");
    var head = el("div", "knd-card-head");
    var titleWrap = el("div", "knd-card-main");
    titleWrap.appendChild(el("div", "knd-card-title", "Teste de velocidade"));
    titleWrap.appendChild(el("div", "knd-card-sub", "Download e upload via speed.cloudflare.com; latência por requisições de 0 byte. Amostra inicial de 5 MB (download) e 2 MB (upload), transferência cronometrada sem TTFB e repetida quando cai muito por engasgo da rede."));
    head.appendChild(titleWrap);
    var controls = el("div", "knd-head-actions");
    var btn = el("button", "knd-btn knd-btn-primary knd-btn-sm", "Iniciar teste");
    btn.type = "button";
    btn.id = "knd-speed-run";
    btn.addEventListener("click", function () {
      if (model.speed.status === "running" || !model.view) return;
      measureSpeed(model.view.ctx);
    });
    controls.appendChild(btn);
    var statePill = pill("parado", "neutral");
    statePill.id = "knd-speed-state";
    controls.appendChild(statePill);
    head.appendChild(controls);
    card.appendChild(head);

    var bar = el("div", "knd-progress");
    var fill = el("i");
    fill.id = "knd-speed-fill";
    bar.appendChild(fill);
    card.appendChild(bar);

    var progRow = el("div", "knd-progress-text");
    var progText = el("span", "", "Pronto para medir.");
    progText.id = "knd-speed-prog";
    var progPct = el("span", "", "");
    progPct.id = "knd-speed-pct";
    progRow.appendChild(progText);
    progRow.appendChild(progPct);
    card.appendChild(progRow);

    var errBox = el("div", "knd-error");
    errBox.id = "knd-speed-err";
    errBox.hidden = true;
    card.appendChild(errBox);
    panel.appendChild(card);

    var grid = el("div", "knd-grid");
    function stat(id, label) {
      var box = el("div", "knd-stat");
      box.appendChild(el("div", "knd-stat-label", label));
      var value = el("div", "knd-stat-value", "—");
      value.id = "knd-" + id + "-value";
      var detail = el("div", "knd-stat-detail", "");
      detail.id = "knd-" + id + "-detail";
      box.appendChild(value);
      box.appendChild(detail);
      grid.appendChild(box);
      return { value: value, detail: detail };
    }
    var stats = {
      ping: stat("speed-ping", "Ping"),
      jitter: stat("speed-jitter", "Jitter"),
      down: stat("speed-down", "Download"),
      up: stat("speed-up", "Upload")
    };
    panel.appendChild(grid);

    var note = el("div", "knd-note", "Mbps = megabits por segundo (1 Mbps = 1.000.000 bits/s). Ping e jitter em milissegundos; a primeira amostra de ping é descartada para aquecer DNS/TLS. Nada é enviado ao daemon do Kore.");
    panel.appendChild(note);

    view.refs.speed = {
      panel: panel, btn: btn, statePill: statePill, bar: bar, fill: fill,
      progText: progText, progPct: progPct, errBox: errBox, stats: stats
    };
    return panel;
  }

  function buildProxyPanel(view) {
    var panel = el("section", "knd-panel");
    panel.id = "knd-panel-proxy";
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "knd-tab-proxy");

    var card = el("div", "knd-card");
    var head = el("div", "knd-card-head");
    var titleWrap = el("div", "knd-card-main");
    titleWrap.appendChild(el("div", "knd-card-title", "Portas locais em " + DATA.portProbe.host));
    titleWrap.appendChild(el("div", "knd-card-sub", DATA.portProbe.ports.length + " portas comuns de proxy (SOCKS, HTTP, mixed) sondadas com fetch no-cors e timeout de " + DATA.portProbe.timeoutMs + " ms."));
    head.appendChild(titleWrap);
    var controls = el("div", "knd-head-actions");
    var btn = el("button", "knd-btn knd-btn-primary knd-btn-sm", "Escanear portas");
    btn.type = "button";
    btn.id = "knd-proxy-run";
    btn.addEventListener("click", function () {
      if (model.proxy.status === "running" || !model.view) return;
      measureProxy(model.view.ctx);
    });
    controls.appendChild(btn);
    var statePill = pill("parado", "neutral");
    statePill.id = "knd-proxy-state";
    controls.appendChild(statePill);
    head.appendChild(controls);
    card.appendChild(head);

    var bar = el("div", "knd-progress");
    var fill = el("i");
    fill.id = "knd-proxy-fill";
    bar.appendChild(fill);
    card.appendChild(bar);

    var progRow = el("div", "knd-progress-text");
    var progText = el("span", "", "Pronto para sondar.");
    progText.id = "knd-proxy-prog";
    var progPct = el("span", "", "");
    progPct.id = "knd-proxy-pct";
    progRow.appendChild(progText);
    progRow.appendChild(progPct);
    card.appendChild(progRow);

    var errBox = el("div", "knd-error");
    errBox.id = "knd-proxy-err";
    errBox.hidden = true;
    card.appendChild(errBox);

    var portsList = el("div", "knd-list");
    portsList.id = "knd-proxy-ports";
    card.appendChild(portsList);
    panel.appendChild(card);

    var flagsCard = el("div", "knd-card");
    flagsCard.appendChild(el("div", "knd-card-title", "IP público e flags de proxy"));
    flagsCard.appendChild(el("div", "knd-card-sub", "ip-api.com: proxy, hosting, mobile, ASN/ISP, localização. Consulta HTTP; se o host bloquear, a seção mostra o motivo."));
    var flagsBox = el("div", "knd-list");
    flagsBox.id = "knd-proxy-flags";
    flagsCard.appendChild(flagsBox);
    panel.appendChild(flagsCard);

    panel.appendChild(el("div", "knd-note", "Aberto = a porta respondeu a uma requisição HTTP opaca (proxy HTTP ativo). Sem resposta = conexão ficou pendurada até o timeout — típico de SOCKS puro, que o renderer não fala diretamente — ou porta filtrada. Fechado = recusa/erro rápido. Confira qualquer porta aberta ou sem resposta antes de concluir."));

    view.refs.proxy = {
      panel: panel, btn: btn, statePill: statePill, bar: bar, fill: fill,
      progText: progText, progPct: progPct, errBox: errBox,
      portsList: portsList, flagsBox: flagsBox
    };
    return panel;
  }

  function buildLeakPanel(view) {
    var panel = el("section", "knd-panel");
    panel.id = "knd-panel-leak";
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "knd-tab-leak");

    var card = el("div", "knd-card");
    var head = el("div", "knd-card-head");
    var titleWrap = el("div", "knd-card-main");
    titleWrap.appendChild(el("div", "knd-card-title", "Verificação de vazamentos"));
    titleWrap.appendChild(el("div", "knd-card-sub", "Consistência de IP entre " + DATA.identity.length + " serviços, IPv4/IPv6, WebRTC via STUN, resolvedor DNS e headers de proxy."));
    head.appendChild(titleWrap);
    var controls = el("div", "knd-head-actions");
    var btn = el("button", "knd-btn knd-btn-primary knd-btn-sm", "Verificar vazamentos");
    btn.type = "button";
    btn.id = "knd-leak-run";
    btn.addEventListener("click", function () {
      if (model.leak.status === "running" || !model.view) return;
      measureLeak(model.view.ctx);
    });
    controls.appendChild(btn);
    var statePill = pill("parado", "neutral");
    statePill.id = "knd-leak-state";
    controls.appendChild(statePill);
    head.appendChild(controls);
    card.appendChild(head);

    var errBox = el("div", "knd-error");
    errBox.id = "knd-leak-err";
    errBox.hidden = true;
    card.appendChild(errBox);

    var verdict = el("div", "knd-list");
    verdict.id = "knd-leak-verdict";
    card.appendChild(verdict);

    var checks = el("div", "knd-list");
    checks.id = "knd-leak-checks";
    card.appendChild(checks);
    panel.appendChild(card);

    var idCard = el("div", "knd-card");
    idCard.appendChild(el("div", "knd-card-title", "IP público por serviço"));
    idCard.appendChild(el("div", "knd-card-sub", "Todos os serviços HTTPS são consultados direto do renderer; divergência entre IPv4 ou entre IPv6 gera alerta."));
    var identity = el("div", "knd-list");
    identity.id = "knd-leak-identity";
    idCard.appendChild(identity);
    panel.appendChild(idCard);

    var detailsCard = el("div", "knd-card");
    detailsCard.appendChild(el("div", "knd-card-title", "Detalhes técnicos"));
    detailsCard.appendChild(el("div", "knd-card-sub", "Candidatos ICE do WebRTC, resolvedor DNS (edns.ip-api.com), origens IPv4/IPv6 e headers vistos pelo httpbin."));
    var details = el("div", "knd-list");
    details.id = "knd-leak-details";
    detailsCard.appendChild(details);
    panel.appendChild(detailsCard);

    panel.appendChild(el("div", "knd-note", "Candidatos ICE mDNS (*.local) e endereços privados são ignorados na comparação. O STUN pode falhar em redes que bloqueiam UDP; nesse caso a linha WebRTC fica informativa e não acusa vazamento."));

    view.refs.leak = {
      panel: panel, btn: btn, statePill: statePill, errBox: errBox,
      verdict: verdict, checks: checks, identity: identity, details: details
    };
    return panel;
  }

  async function runAll(ctx) {
    await measureSpeed(ctx);
    if (!ctx.alive) return;
    await measureProxy(ctx);
    if (!ctx.alive) return;
    await measureLeak(ctx);
    if (!ctx.alive) return;
    notify("Kore Net Diag: diagnóstico completo concluído");
  }

  function mount(container, opts) {
    if (!container || typeof document === "undefined") return function () {};
    if (model.view && typeof model.view.cleanup === "function") {
      try { model.view.cleanup(); } catch (e) {}
    }
    var view = {
      mounted: true, ctx: makeCtx(), container: container,
      refs: { speed: {}, proxy: {}, leak: {}, tabs: {}, panels: {} },
      portSig: "", flagSig: "", leakSig: ""
    };
    opts = opts || {};

    // Container reaproveitado (remonte do hub): descarta root antigo antes de criar o novo.
    if (container.querySelector) {
      var staleRoot = container.querySelector("#knd-root");
      if (staleRoot && staleRoot.parentNode) staleRoot.parentNode.removeChild(staleRoot);
    }

    var root = el("div", "knd knd-root");
    root.id = "knd-root";

    var head = el("div", "knd-head");
    var brand = el("div", "knd-brand");
    brand.appendChild(el("span", "knd-brand-dot"));
    brand.appendChild(el("span", "", "Kore Net Diag"));
    brand.appendChild(el("span", "knd-ver", "v" + VERSION));
    head.appendChild(brand);
    var headActions = el("div", "knd-head-actions");
    var runAllBtn = el("button", "knd-btn knd-btn-primary", "Diagnóstico completo");
    runAllBtn.type = "button";
    runAllBtn.id = "knd-run-all";
    runAllBtn.addEventListener("click", function () {
      if (anyRunning() || !model.view) return;
      runAll(model.view.ctx);
    });
    headActions.appendChild(runAllBtn);
    if (opts.overlay) {
      var closeBtn = el("button", "knd-btn knd-btn-sm knd-close", "Fechar");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "Fechar diagnóstico de rede");
      closeBtn.addEventListener("click", function () {
        if (typeof opts.onClose === "function") opts.onClose();
      });
      headActions.appendChild(closeBtn);
    }
    head.appendChild(headActions);
    root.appendChild(head);
    view.refs.runAll = runAllBtn;

    var tabs = el("nav", "knd-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Seções do diagnóstico de rede");
    TAB_DEFS.forEach(function (def) {
      var b = el("button", "knd-tab");
      b.type = "button";
      b.id = "knd-tab-" + def.id;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", "knd-panel-" + def.id);
      b.appendChild(el("span", "", def.label));
      var badge = el("span", "knd-tab-badge", "0");
      badge.hidden = true;
      b.appendChild(badge);
      b.addEventListener("click", function () { selectTab(def.id); });
      b.addEventListener("keydown", function (ev) {
        if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
        ev.preventDefault();
        var order = ["speed", "proxy", "leak"];
        var idx = order.indexOf(def.id);
        var nextId = order[(idx + (ev.key === "ArrowRight" ? 1 : order.length - 1)) % order.length];
        selectTab(nextId);
        var nextBtn = view.refs.tabs[nextId];
        if (nextBtn) nextBtn.focus();
      });
      tabs.appendChild(b);
      view.refs.tabs[def.id] = b;
    });
    root.appendChild(tabs);

    var panelsWrap = el("div", "knd-panels-wrap");
    var speedPanel = buildSpeedPanel(view);
    var proxyPanel = buildProxyPanel(view);
    var leakPanel = buildLeakPanel(view);
    view.refs.panels.speed = speedPanel;
    view.refs.panels.proxy = proxyPanel;
    view.refs.panels.leak = leakPanel;
    panelsWrap.appendChild(speedPanel);
    panelsWrap.appendChild(proxyPanel);
    panelsWrap.appendChild(leakPanel);
    root.appendChild(panelsWrap);

    var foot = el("div", "knd-foot");
    var footLast = el("span", "", "Último teste salvo: nenhum.");
    footLast.id = "knd-foot-last";
    var footNote = el("span", "", "Endpoints públicos listados no README; nenhum dado vai para o daemon.");
    foot.appendChild(footLast);
    foot.appendChild(footNote);
    root.appendChild(foot);
    view.refs.footLast = footLast;

    container.appendChild(root);
    model.view = view;

    view.cleanup = function () {
      if (!view.mounted) return;
      view.mounted = false;
      cleanupCtx(view.ctx);
      if (model.view === view) model.view = null;
    };

    paint();
    return function () { view.cleanup(); };
  }

  sdk.registerPanel({
    id: PLUGIN_ID,
    title: "Kore Net Diag",
    subtitle: "velocidade, proxies e vazamentos",
    badge: "rede",
    render: mount
  });

  // ---------------------------------------------------------------------------
  // Botão flutuante de overlay, ancorado ao lado do composer do chat do Kore.
  // DOM próprio em document.body: não depende de slots internos do renderer.
  // ---------------------------------------------------------------------------

  var FAB_ID = "knd-fab";
  var OVERLAY_ID = "knd-overlay";
  var overlayState = {
    fab: null, el: null, panel: null, prevContainer: null,
    onKey: null, onResize: null, ro: null, timer: 0,
    domReady: null, prevFocus: null
  };

  function findComposerRect() {
    if (typeof document === "undefined" || !document.querySelectorAll) return null;
    var list = document.querySelectorAll('[data-component="composer"]');
    var best = null;
    var vw = (typeof window !== "undefined" && window.innerWidth) || 0;
    var vh = (typeof window !== "undefined" && window.innerHeight) || 0;
    for (var i = 0; i < list.length; i++) {
      var node = list[i];
      if (!node.getClientRects || node.getClientRects().length === 0) continue;
      var cs = (typeof getComputedStyle === "function") ? getComputedStyle(node) : null;
      if (cs && (cs.display === "none" || cs.visibility === "hidden")) continue;
      var r = node.getBoundingClientRect();
      if (!r || r.width < 160 || r.height < 24) continue;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      if (!best || r.bottom > best.bottom || (r.bottom === best.bottom && r.width > best.width)) {
        best = { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
      }
    }
    return best;
  }

  function placeFab() {
    var fab = overlayState.fab;
    if (!fab || typeof window === "undefined") return;
    var r = findComposerRect();
    var vw = window.innerWidth || 0;
    var vh = window.innerHeight || 0;
    var bw = fab.offsetWidth || 96;
    var bh = fab.offsetHeight || 32;
    var margin = 12;
    var gap = 10;
    if (r && r.width > 0 && vw > 0) {
      // Ao lado direito do composer, alinhado ao rodapé; sobe acima dele quando falta espaço.
      var left = r.right + gap;
      var top = Math.min(vh - bh - margin, Math.max(margin, r.bottom - bh - 8));
      if (left + bw > vw - margin) {
        left = Math.min(vw - bw - margin, Math.max(margin, r.right - bw - 12));
        top = Math.max(margin, r.top - bh - 8);
      }
      fab.style.left = Math.round(left) + "px";
      fab.style.top = Math.round(top) + "px";
      fab.style.right = "auto";
      fab.style.bottom = "auto";
      fab.setAttribute("data-knd-anchor", "composer");
      return;
    }
    // Sem composer visível (outras telas): canto inferior direito, acima do widget do hub.
    fab.style.left = "auto";
    fab.style.top = "auto";
    fab.style.right = "20px";
    fab.style.bottom = "112px";
    fab.setAttribute("data-knd-anchor", "corner");
  }

  function buildFab() {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = FAB_ID;
    btn.className = "knd-fab";
    btn.title = "Kore Net Diag - diagnóstico de rede (velocidade, proxies, vazamentos)";
    btn.setAttribute("aria-label", "Abrir Kore Net Diag: diagnóstico de rede");
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML =
      '<span class="knd-fab-dot" aria-hidden="true"></span>' +
      '<svg class="knd-fab-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M1.5 8h2.8l2-4.5 3.2 9 2.2-4.5h2.8"/></svg>' +
      '<span class="knd-fab-label">Rede</span>';
    btn.addEventListener("click", function () {
      if (overlayState.el) closeOverlay(); else openOverlay();
    });
    return btn;
  }

  function overlayFocusables() {
    var panel = overlayState.panel;
    if (!panel) return [];
    var nodes = panel.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect ? nodes[i].getBoundingClientRect() : null;
      if (r && r.width > 0 && r.height > 0) out.push(nodes[i]);
    }
    return out;
  }

  function openOverlay() {
    if (typeof document === "undefined" || overlayState.el) return;
    var prev = null;
    if (model.view && model.view.container && model.view.container.isConnected) prev = model.view.container;

    var ov = document.createElement("div");
    ov.id = OVERLAY_ID;
    ov.className = "knd-ov";

    var backdrop = document.createElement("div");
    backdrop.className = "knd-ov-backdrop";
    backdrop.addEventListener("click", function () { closeOverlay(); });
    ov.appendChild(backdrop);

    var panel = document.createElement("div");
    panel.className = "knd-ov-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "Kore Net Diag - diagnóstico de rede");
    panel.tabIndex = -1;

    var body = document.createElement("div");
    body.className = "knd-ov-body";
    body.id = "knd-ov-body";
    panel.appendChild(body);
    ov.appendChild(panel);

    overlayState.el = ov;
    overlayState.panel = panel;
    overlayState.prevContainer = prev;
    overlayState.prevFocus = (typeof document.activeElement !== "undefined") ? document.activeElement : null;
    document.body.appendChild(ov);
    if (overlayState.fab) overlayState.fab.setAttribute("aria-expanded", "true");

    mount(body, { overlay: true, onClose: closeOverlay });

    overlayState.onKey = function (ev) {
      if (!overlayState.el) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        closeOverlay();
        return;
      }
      if (ev.key !== "Tab") return;
      var vis = overlayFocusables();
      if (!vis.length) { ev.preventDefault(); return; }
      var first = vis[0], last = vis[vis.length - 1];
      var active = document.activeElement;
      var inside = active && overlayState.panel && overlayState.panel.contains(active);
      if (ev.shiftKey) {
        if (active === first || !inside) { ev.preventDefault(); last.focus(); }
      } else if (active === last || !inside) {
        ev.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", overlayState.onKey, true);

    var closeBtn = body.querySelector(".knd-close");
    if (closeBtn && typeof closeBtn.focus === "function") {
      try { closeBtn.focus({ preventScroll: true }); } catch (e) { try { closeBtn.focus(); } catch (e2) {} }
    } else if (typeof panel.focus === "function") {
      try { panel.focus({ preventScroll: true }); } catch (e3) {}
    }
  }

  function closeOverlay() {
    if (!overlayState.el) return;
    var prev = overlayState.prevContainer;
    var prevFocus = overlayState.prevFocus;
    if (overlayState.onKey) {
      try { document.removeEventListener("keydown", overlayState.onKey, true); } catch (e) {}
      overlayState.onKey = null;
    }
    if (model.view && typeof model.view.cleanup === "function") {
      try { model.view.cleanup(); } catch (e) {}
    }
    if (overlayState.el.parentNode) overlayState.el.parentNode.removeChild(overlayState.el);
    overlayState.el = null;
    overlayState.panel = null;
    overlayState.prevContainer = null;
    overlayState.prevFocus = null;
    if (overlayState.fab) overlayState.fab.setAttribute("aria-expanded", "false");
    if (prev && prev.isConnected) {
      // O mount do overlay descartou a view anterior; o container do hub ainda tem o root antigo.
      while (prev.firstChild) prev.removeChild(prev.firstChild);
      mount(prev);
    }
    var fab = overlayState.fab;
    if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === "function") {
      try { prevFocus.focus({ preventScroll: true }); } catch (e3) { try { prevFocus.focus(); } catch (e4) {} }
    } else if (fab && typeof fab.focus === "function") {
      try { fab.focus({ preventScroll: true }); } catch (e5) {}
    }
  }

  function teardownOverlayUi() {
    if (overlayState.timer) { clearInterval(overlayState.timer); overlayState.timer = 0; }
    if (overlayState.ro) { try { overlayState.ro.disconnect(); } catch (e) {} overlayState.ro = null; }
    if (overlayState.onResize && typeof window !== "undefined") {
      try { window.removeEventListener("resize", overlayState.onResize); } catch (e) {}
    }
    overlayState.onResize = null;
    if (overlayState.domReady && typeof document !== "undefined") {
      try { document.removeEventListener("DOMContentLoaded", overlayState.domReady); } catch (e) {}
    }
    overlayState.domReady = null;
    if (overlayState.onKey) {
      try { document.removeEventListener("keydown", overlayState.onKey, true); } catch (e) {}
      overlayState.onKey = null;
    }
    if (model.view && typeof model.view.cleanup === "function") {
      try { model.view.cleanup(); } catch (e) {}
    }
    if (overlayState.el && overlayState.el.parentNode) overlayState.el.parentNode.removeChild(overlayState.el);
    overlayState.el = null;
    overlayState.panel = null;
    overlayState.prevContainer = null;
    overlayState.prevFocus = null;
    if (overlayState.fab && overlayState.fab.parentNode) overlayState.fab.parentNode.removeChild(overlayState.fab);
    overlayState.fab = null;
    if (typeof window !== "undefined" && window.__kndDiagCleanup === teardownOverlayUi) window.__kndDiagCleanup = null;
  }

  function initOverlayUi() {
    if (typeof document === "undefined" || !document.body) return;
    // Limpa resíduos de uma avaliação anterior do bundle (reload do plugin sem cleanup do host).
    if (typeof window !== "undefined" && typeof window.__kndDiagCleanup === "function") {
      try { window.__kndDiagCleanup(); } catch (e) {}
    }
    var staleFab = document.getElementById(FAB_ID);
    if (staleFab && staleFab.parentNode) staleFab.parentNode.removeChild(staleFab);
    var staleOv = document.getElementById(OVERLAY_ID);
    if (staleOv && staleOv.parentNode) staleOv.parentNode.removeChild(staleOv);

    var fab = buildFab();
    overlayState.fab = fab;
    document.body.appendChild(fab);
    placeFab();

    overlayState.onResize = function () { placeFab(); };
    window.addEventListener("resize", overlayState.onResize);

    if (typeof ResizeObserver === "function") {
      var ro = new ResizeObserver(function () { placeFab(); });
      try { ro.observe(document.body); } catch (e) {}
      overlayState.ro = ro;
    }
    // Reancora quando o composer remonta (troca de sessão/rota) sem observer na árvore inteira do chat.
    overlayState.timer = setInterval(placeFab, 900);

    if (typeof window !== "undefined") window.__kndDiagCleanup = teardownOverlayUi;
    try {
      if (sdk && typeof sdk.registerCleanup === "function") sdk.registerCleanup(teardownOverlayUi);
      if (typeof window !== "undefined" && window.Kore && window.Kore !== sdk && typeof window.Kore.registerCleanup === "function") {
        window.Kore.registerCleanup(teardownOverlayUi);
      }
    } catch (e) {}
  }

  if (typeof document !== "undefined") {
    if (document.body) {
      initOverlayUi();
    } else {
      overlayState.domReady = function () {
        overlayState.domReady = null;
        initOverlayUi();
      };
      document.addEventListener("DOMContentLoaded", overlayState.domReady);
    }
  }
})();
