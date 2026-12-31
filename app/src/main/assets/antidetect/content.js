(function () {
  "use strict";

  const FALLBACK_PROFILE = {
    profileId: "0000",
    deviceName: "Fallback Generic",
    userAgent: "Mozilla/5.0 (Android 14; Mobile; rv:135.0) Gecko/135.0 Firefox/135.0",
    platform: "Linux aarch64",
    hardwareConcurrency: 8,
    deviceMemory: 8,
    screenWidth: 412,
    screenHeight: 915,
    pixelRatio: 3.5,
    webglVendor: "Qualcomm",
    webglRenderer: "Adreno (TM) 740",
    canvasSeed: 123.456,
    audioSeed: 789.012,
    timezone: "Asia/Jakarta"
  };

  // ── Worker scope spoof (dijalankan di Dedicated/SharedWorker) ──
  function workerSpoof(PROFILE) {
    "use strict";

    const hooked = new WeakSet();
    const origToString = Function.prototype.toString;
    Function.prototype.toString = function () {
      if (hooked.has(this)) return "function () { [native code] }";
      return origToString.call(this);
    };
    hooked.add(Function.prototype.toString);

    function hookGetter(obj, prop, value) {
      if (!obj) return false;
      try {
        const getter = function () { return value; };
        hooked.add(getter);
        Object.defineProperty(obj, prop, { get: getter, configurable: true });
        return true;
      } catch (_) { return false; }
    }

    function hookGetterEither(proto, instance, prop, value) {
      if (hookGetter(proto, prop, value)) return true;
      return hookGetter(instance, prop, value);
    }

    const navProto =
      (typeof WorkerNavigator !== "undefined" && WorkerNavigator.prototype) ||
      (typeof Navigator !== "undefined" && Navigator.prototype) ||
      null;
    const nav = (typeof self !== "undefined" && self.navigator) || null;

    hookGetterEither(navProto, nav, "userAgent", PROFILE.userAgent);
    hookGetterEither(navProto, nav, "appVersion",
      PROFILE.userAgent.replace(/^Mozilla\//, ""));
    hookGetterEither(navProto, nav, "platform", PROFILE.platform);
    hookGetterEither(navProto, nav, "oscpu", PROFILE.platform);
    hookGetterEither(navProto, nav, "hardwareConcurrency", PROFILE.hardwareConcurrency);
    hookGetterEither(navProto, nav, "deviceMemory", PROFILE.deviceMemory);
    hookGetterEither(navProto, nav, "webdriver", false);

    // WebGL di worker (OffscreenCanvas)
    function hookWebGL(proto) {
      if (!proto || !proto.getParameter) return;
      const orig = proto.getParameter;
      const wrapped = function (pname) {
        if (pname === 37445) return PROFILE.webglVendor;
        if (pname === 37446) return PROFILE.webglRenderer;
        if (pname === 7936) return "Mozilla";
        if (pname === 7937) return "Mozilla";
        return orig.call(this, pname);
      };
      hooked.add(wrapped);
      try { proto.getParameter = wrapped; } catch (_) {}
    }
    if (typeof WebGLRenderingContext !== "undefined") hookWebGL(WebGLRenderingContext.prototype);
    if (typeof WebGL2RenderingContext !== "undefined") hookWebGL(WebGL2RenderingContext.prototype);

    // Intl timezone
    if (typeof Intl !== "undefined" && Intl.DateTimeFormat) {
      const Orig = Intl.DateTimeFormat;
      const Wrapped = function (locales, options) {
        return new Orig(locales, Object.assign({}, options, {
          timeZone: PROFILE.timezone
        }));
      };
      Wrapped.prototype = Orig.prototype;
      Wrapped.supportedLocalesOf = Orig.supportedLocalesOf;
      hooked.add(Wrapped);
      try { Intl.DateTimeFormat = Wrapped; } catch (_) {}

      if (Orig.prototype && Orig.prototype.resolvedOptions) {
        const origResolved = Orig.prototype.resolvedOptions;
        const wrappedResolved = function () {
          const result = origResolved.call(this);
          try { result.timeZone = PROFILE.timezone; } catch (_) {}
          return result;
        };
        hooked.add(wrappedResolved);
        try { Orig.prototype.resolvedOptions = wrappedResolved; } catch (_) {}
      }
    }
  }

  // ── Main page spoof ──
  function installSpoof(PROFILE, WORKER_SPOOF_SRC) {
    "use strict";

    const hooked = new WeakSet();
    const origToString = Function.prototype.toString;
    Function.prototype.toString = function () {
      if (hooked.has(this)) return "function () { [native code] }";
      return origToString.call(this);
    };
    hooked.add(Function.prototype.toString);

    function replaceMethod(obj, name, fn) {
      if (!obj) return false;
      try {
        Object.defineProperty(obj, name, {
          value: fn,
          configurable: true,
          writable: true
        });
        return true;
      } catch (_) {
        try { obj[name] = fn; return true; } catch (_) { return false; }
      }
    }

    function hookGetter(obj, prop, value) {
      if (!obj) return false;
      try {
        const getter = function () { return value; };
        hooked.add(getter);
        Object.defineProperty(obj, prop, { get: getter, configurable: true });
        return true;
      } catch (_) { return false; }
    }

    function hookGetterEither(proto, instance, prop, value) {
      if (hookGetter(proto, prop, value)) return true;
      return hookGetter(instance, prop, value);
    }

    window.__adUpdateProfile = function (jsonStr) {
      try {
        const p = JSON.parse(jsonStr);
        Object.assign(PROFILE, p);
      } catch (_) {}
    };

    // Navigator
    const navProto = typeof Navigator !== "undefined" ? Navigator.prototype : null;
    hookGetterEither(navProto, navigator, "userAgent", PROFILE.userAgent);
    hookGetterEither(navProto, navigator, "platform", PROFILE.platform);
    hookGetterEither(navProto, navigator, "oscpu", PROFILE.platform);
    hookGetterEither(navProto, navigator, "hardwareConcurrency", PROFILE.hardwareConcurrency);
    hookGetterEither(navProto, navigator, "deviceMemory", PROFILE.deviceMemory);
    hookGetterEither(navProto, navigator, "webdriver", false);

    const appVersion = PROFILE.userAgent.replace(/^Mozilla\//, "");
    hookGetterEither(navProto, navigator, "appVersion", appVersion);

    // Screen
    const screenProto = typeof Screen !== "undefined" ? Screen.prototype : null;
    hookGetterEither(screenProto, screen, "width", PROFILE.screenWidth);
    hookGetterEither(screenProto, screen, "height", PROFILE.screenHeight);
    hookGetterEither(screenProto, screen, "availWidth", PROFILE.screenWidth);
    hookGetterEither(screenProto, screen, "availHeight", PROFILE.screenHeight);
    hookGetterEither(screenProto, screen, "colorDepth", 24);
    hookGetterEither(screenProto, screen, "pixelDepth", 24);

    const winProto = typeof Window !== "undefined" ? Window.prototype : null;
    hookGetterEither(winProto, window, "devicePixelRatio", PROFILE.pixelRatio);

    // WebGL
    function hookWebGL(proto) {
      if (!proto || !proto.getParameter) return;
      const origGetParameter = proto.getParameter;
      const wrapped = function (pname) {
        if (pname === 37445) return PROFILE.webglVendor;
        if (pname === 37446) return PROFILE.webglRenderer;
        if (pname === 7936) return "Mozilla";
        if (pname === 7937) return "Mozilla";
        return origGetParameter.call(this, pname);
      };
      hooked.add(wrapped);
      replaceMethod(proto, "getParameter", wrapped);
    }
    if (typeof WebGLRenderingContext !== "undefined") {
      hookWebGL(WebGLRenderingContext.prototype);
    }
    if (typeof WebGL2RenderingContext !== "undefined") {
      hookWebGL(WebGL2RenderingContext.prototype);
    }

    // Canvas noise
    function applyCanvasNoise(data, seed) {
      const limit = Math.min(data.length, 4096 * 4);
      for (let i = 0; i < limit; i += 4) {
        const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
        const v = (n - Math.floor(n)) * 2 - 1;
        data[i] = Math.max(0, Math.min(255, data[i] + v));
      }
    }

    if (typeof HTMLCanvasElement !== "undefined" &&
        HTMLCanvasElement.prototype.toDataURL) {
      const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
      const wrappedToDataURL = function (type, quality) {
        try {
          const clone = document.createElement("canvas");
          clone.width = this.width;
          clone.height = this.height;
          const ctx = clone.getContext("2d");
          if (!ctx) return origToDataURL.call(this, type, quality);
          ctx.drawImage(this, 0, 0);
          const imageData = ctx.getImageData(0, 0, clone.width, clone.height);
          applyCanvasNoise(imageData.data, PROFILE.canvasSeed);
          ctx.putImageData(imageData, 0, 0);
          return origToDataURL.call(clone, type, quality);
        } catch (_) {
          return origToDataURL.call(this, type, quality);
        }
      };
      hooked.add(wrappedToDataURL);
      replaceMethod(HTMLCanvasElement.prototype, "toDataURL", wrappedToDataURL);
    }

    if (typeof CanvasRenderingContext2D !== "undefined" &&
        CanvasRenderingContext2D.prototype.getImageData) {
      const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
      const wrappedGetImageData = function (sx, sy, sw, sh) {
        const imageData = origGetImageData.call(this, sx, sy, sw, sh);
        applyCanvasNoise(imageData.data,
          PROFILE.canvasSeed + sx * 0.001 + sy * 0.001);
        return imageData;
      };
      hooked.add(wrappedGetImageData);
      replaceMethod(CanvasRenderingContext2D.prototype,
        "getImageData", wrappedGetImageData);
    }

    // Audio
    if (typeof AudioBuffer !== "undefined" &&
        AudioBuffer.prototype.getChannelData) {
      const origGetChannelData = AudioBuffer.prototype.getChannelData;
      const processedBuffers = new WeakSet();
      const wrappedGetChannelData = function (channel) {
        const data = origGetChannelData.call(this, channel);
        if (!processedBuffers.has(this)) {
          processedBuffers.add(this);
          for (let i = 0; i < data.length; i++) {
            const n = Math.sin(
              PROFILE.audioSeed * 12.9898 + channel * 78.233 + i * 37.719
            ) * 43758.5453;
            data[i] += ((n - Math.floor(n)) * 2 - 1) * 1e-7;
          }
        }
        return data;
      };
      hooked.add(wrappedGetChannelData);
      replaceMethod(AudioBuffer.prototype, "getChannelData", wrappedGetChannelData);
    }

    // Intl timezone
    if (typeof Intl !== "undefined" && Intl.DateTimeFormat) {
      const OrigDateTimeFormat = Intl.DateTimeFormat;
      const WrappedDateTimeFormat = function (locales, options) {
        const opts = Object.assign({}, options, {
          timeZone: PROFILE.timezone
        });
        return new OrigDateTimeFormat(locales, opts);
      };
      WrappedDateTimeFormat.prototype = OrigDateTimeFormat.prototype;
      WrappedDateTimeFormat.supportedLocalesOf =
        OrigDateTimeFormat.supportedLocalesOf;
      hooked.add(WrappedDateTimeFormat);
      try { Intl.DateTimeFormat = WrappedDateTimeFormat; } catch (_) {}

      if (OrigDateTimeFormat.prototype &&
          OrigDateTimeFormat.prototype.resolvedOptions) {
        const origResolvedOptions = OrigDateTimeFormat.prototype.resolvedOptions;
        const wrappedResolvedOptions = function () {
          const result = origResolvedOptions.call(this);
          try { result.timeZone = PROFILE.timezone; } catch (_) {}
          return result;
        };
        hooked.add(wrappedResolvedOptions);
        replaceMethod(OrigDateTimeFormat.prototype,
          "resolvedOptions", wrappedResolvedOptions);
      }
    }

    // Block ServiceWorker registration
    if (typeof ServiceWorkerContainer !== "undefined" &&
        ServiceWorkerContainer.prototype.register) {
      const blockedRegister = function () {
        return Promise.reject(new DOMException(
          "ServiceWorker disabled by antidetect policy", "NotSupportedError"
        ));
      };
      hooked.add(blockedRegister);
      replaceMethod(ServiceWorkerContainer.prototype, "register", blockedRegister);
    }

    // ── Track Blob URLs so we can prepend boot without importScripts ──
    const blobMap = new Map();
    const OrigCreateObjectURL = URL.createObjectURL;
    const OrigRevokeObjectURL = URL.revokeObjectURL;

    const WrappedCreateObjectURL = function (obj) {
      const url = OrigCreateObjectURL.call(URL, obj);
      try { blobMap.set(url, obj); } catch (_) {}
      return url;
    };
    hooked.add(WrappedCreateObjectURL);
    replaceMethod(URL, "createObjectURL", WrappedCreateObjectURL);

    const WrappedRevokeObjectURL = function (url) {
      try { blobMap.delete(url); } catch (_) {}
      return OrigRevokeObjectURL.call(URL, url);
    };
    hooked.add(WrappedRevokeObjectURL);
    replaceMethod(URL, "revokeObjectURL", WrappedRevokeObjectURL);

    function makeWorkerBootstrap() {
      return "(" + WORKER_SPOOF_SRC + ")(" + JSON.stringify(PROFILE) + ");\n";
    }

    // ── Dedicated Worker ──
    if (typeof window.Worker !== "undefined") {
      const OrigWorker = window.Worker;
      const WrappedWorker = function (url, options) {
        try {
          const abs = new URL(url, location.href).href;
          const boot = makeWorkerBootstrap();

          if (abs.startsWith("blob:") && blobMap.has(abs)) {
            const origBlob = blobMap.get(abs);
            const newBlob = new Blob([boot, origBlob], {
              type: origBlob.type || "application/javascript"
            });
            const newUrl = OrigCreateObjectURL.call(URL, newBlob);
            const w = new OrigWorker(newUrl, options);
            setTimeout(function () {
              try { OrigRevokeObjectURL.call(URL, newUrl); } catch (_) {}
            }, 10000);
            return w;
          }

          const isModule = options && options.type === "module";
          const loader = isModule
            ? "import(" + JSON.stringify(abs) + ").catch(function(e){console.error(e);});"
            : "try{importScripts(" + JSON.stringify(abs) + ");}catch(e){console.error(e);}";
          const blob = new Blob([boot + loader], {
            type: "application/javascript"
          });
          const blobUrl = OrigCreateObjectURL.call(URL, blob);
          const w = new OrigWorker(blobUrl, options);
          setTimeout(function () {
            try { OrigRevokeObjectURL.call(URL, blobUrl); } catch (_) {}
          }, 10000);
          return w;
        } catch (_) {
          return new OrigWorker(url, options);
        }
      };
      WrappedWorker.prototype = OrigWorker.prototype;
      hooked.add(WrappedWorker);
      replaceMethod(window, "Worker", WrappedWorker);
    }

    // ── SharedWorker ──
    if (typeof window.SharedWorker !== "undefined") {
      const OrigSharedWorker = window.SharedWorker;
      const sharedBlobCache = new Map();

      const WrappedSharedWorker = function (url, options) {
        try {
          const abs = new URL(url, location.href).href;
          const boot = makeWorkerBootstrap();

          if (abs.startsWith("blob:") && blobMap.has(abs)) {
            let cached = sharedBlobCache.get(abs);
            if (!cached) {
              const origBlob = blobMap.get(abs);
              const newBlob = new Blob([boot, origBlob], {
                type: origBlob.type || "application/javascript"
              });
              cached = OrigCreateObjectURL.call(URL, newBlob);
              sharedBlobCache.set(abs, cached);
            }
            return new OrigSharedWorker(cached, options);
          }

          let blobUrl = sharedBlobCache.get(abs);
          if (!blobUrl) {
            const loader =
              "try{importScripts(" + JSON.stringify(abs) + ");}catch(e){console.error(e);}";
            const blob = new Blob([boot + loader], {
              type: "application/javascript"
            });
            blobUrl = OrigCreateObjectURL.call(URL, blob);
            sharedBlobCache.set(abs, blobUrl);
          }
          return new OrigSharedWorker(blobUrl, options);
        } catch (_) {
          return new OrigSharedWorker(url, options);
        }
      };
      WrappedSharedWorker.prototype = OrigSharedWorker.prototype;
      hooked.add(WrappedSharedWorker);
      replaceMethod(window, "SharedWorker", WrappedSharedWorker);
    }
  }

  // ── Sync inject ASAP, passing workerSpoof source into page world ──
  const initialProfile = Object.assign({}, FALLBACK_PROFILE);
  const pageScript =
    "(" + installSpoof.toString() + ")(" +
    JSON.stringify(initialProfile) + "," +
    JSON.stringify(workerSpoof.toString()) + ");";

  try {
    const script = document.createElement("script");
    script.textContent = pageScript;
    (document.head || document.documentElement).appendChild(script);
    script.remove();
  } catch (e) {
    try {
      const pageWindow = window.wrappedJSObject;
      if (pageWindow && typeof pageWindow.eval === "function") {
        pageWindow.eval(pageScript);
      }
    } catch (e2) {
      console.error("Antidetect: gagal injeksi spoof awal", e2);
    }
  }

  // ── Async update profil asli dari storage ──
  (async function () {
    async function getProfile() {
      for (let i = 0; i < 10; i++) {
        try {
          const res = await browser.storage.local.get("fp");
          if (res && res.fp) return res.fp;
        } catch (_) {}
        try {
          const p = await browser.runtime.sendMessage({ type: "GET_PROFILE" });
          if (p) return p;
        } catch (_) {}
        await new Promise(function (r) { setTimeout(r, 50); });
      }
      return null;
    }

    const p = await getProfile();
    if (!p) return;

    try {
      const pageWin = window.wrappedJSObject;
      if (pageWin && typeof pageWin.__adUpdateProfile === "function") {
        pageWin.__adUpdateProfile(JSON.stringify(p));
      }
    } catch (_) {}
  })();
})();
