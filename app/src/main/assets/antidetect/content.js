(async function () {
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

      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return null;
  }

  const profile = (await getProfile()) || FALLBACK_PROFILE;

  function installSpoof(PROFILE) {
    "use strict";

    const hooked = new WeakSet();
    const origToString = Function.prototype.toString;

    Function.prototype.toString = function () {
      if (hooked.has(this)) {
        return "function () { [native code] }";
      }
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
        try {
          obj[name] = fn;
          return true;
        } catch (_) {
          return false;
        }
      }
    }

    function hookGetter(obj, prop, value) {
      if (!obj) return false;
      try {
        const getter = function () {
          return value;
        };
        hooked.add(getter);
        Object.defineProperty(obj, prop, {
          get: getter,
          configurable: true
        });
        return true;
      } catch (_) {
        return false;
      }
    }

    function hookGetterEither(proto, instance, prop, value) {
      if (hookGetter(proto, prop, value)) return true;
      return hookGetter(instance, prop, value);
    }

    // ---------- Navigator ----------
    const navProto = typeof Navigator !== "undefined" ? Navigator.prototype : null;
    hookGetterEither(navProto, navigator, "userAgent", PROFILE.userAgent);
    hookGetterEither(navProto, navigator, "platform", PROFILE.platform);
    hookGetterEither(navProto, navigator, "oscpu", PROFILE.platform);
    hookGetterEither(navProto, navigator, "hardwareConcurrency", PROFILE.hardwareConcurrency);
    hookGetterEither(navProto, navigator, "deviceMemory", PROFILE.deviceMemory);
    hookGetterEither(navProto, navigator, "webdriver", false);

    const appVersion = PROFILE.userAgent.replace(/^Mozilla\//, "");
    hookGetterEither(navProto, navigator, "appVersion", appVersion);

    // ---------- Screen ----------
    const screenProto = typeof Screen !== "undefined" ? Screen.prototype : null;
    hookGetterEither(screenProto, screen, "width", PROFILE.screenWidth);
    hookGetterEither(screenProto, screen, "height", PROFILE.screenHeight);
    hookGetterEither(screenProto, screen, "availWidth", PROFILE.screenWidth);
    hookGetterEither(screenProto, screen, "availHeight", PROFILE.screenHeight);
    hookGetterEither(screenProto, screen, "colorDepth", 24);
    hookGetterEither(screenProto, screen, "pixelDepth", 24);

    // ---------- devicePixelRatio ----------
    const winProto = typeof Window !== "undefined" ? Window.prototype : null;
    hookGetterEither(winProto, window, "devicePixelRatio", PROFILE.pixelRatio);

    // ---------- WebGL ----------
    function hookWebGL(proto) {
      if (!proto || !proto.getParameter) return;

      const origGetParameter = proto.getParameter;
      const wrapped = function (pname) {
        // UNMASKED_VENDOR_WEBGL
        if (pname === 37445) return PROFILE.webglVendor;
        // UNMASKED_RENDERER_WEBGL
        if (pname === 37446) return PROFILE.webglRenderer;
        // VENDOR
        if (pname === 7936) return "Mozilla";
        // RENDERER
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

    // ---------- Canvas noise ----------
    function applyCanvasNoise(data, seed) {
      const limit = Math.min(data.length, 4096 * 4);
      for (let i = 0; i < limit; i += 4) {
        const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
        const v = (n - Math.floor(n)) * 2 - 1;
        data[i] = Math.max(0, Math.min(255, data[i] + v));
      }
    }

    if (
      typeof HTMLCanvasElement !== "undefined" &&
      HTMLCanvasElement.prototype.toDataURL
    ) {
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

    if (
      typeof CanvasRenderingContext2D !== "undefined" &&
      CanvasRenderingContext2D.prototype.getImageData
    ) {
      const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;

      const wrappedGetImageData = function (sx, sy, sw, sh) {
        const imageData = origGetImageData.call(this, sx, sy, sw, sh);
        applyCanvasNoise(
          imageData.data,
          PROFILE.canvasSeed + sx * 0.001 + sy * 0.001
        );
        return imageData;
      };

      hooked.add(wrappedGetImageData);
      replaceMethod(
        CanvasRenderingContext2D.prototype,
        "getImageData",
        wrappedGetImageData
      );
    }

    // ---------- Audio ----------
    if (
      typeof AudioBuffer !== "undefined" &&
      AudioBuffer.prototype.getChannelData
    ) {
      const origGetChannelData = AudioBuffer.prototype.getChannelData;
      const processedBuffers = new WeakSet();

      const wrappedGetChannelData = function (channel) {
        const data = origGetChannelData.call(this, channel);

        if (!processedBuffers.has(this)) {
          processedBuffers.add(this);
          for (let i = 0; i < data.length; i++) {
            const n =
              Math.sin(
                PROFILE.audioSeed * 12.9898 +
                  channel * 78.233 +
                  i * 37.719
              ) * 43758.5453;
            data[i] += ((n - Math.floor(n)) * 2 - 1) * 1e-7;
          }
        }

        return data;
      };

      hooked.add(wrappedGetChannelData);
      replaceMethod(AudioBuffer.prototype, "getChannelData", wrappedGetChannelData);
    }

    // ---------- Intl timezone ----------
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
      try {
        Intl.DateTimeFormat = WrappedDateTimeFormat;
      } catch (_) {}

      if (
        OrigDateTimeFormat.prototype &&
        OrigDateTimeFormat.prototype.resolvedOptions
      ) {
        const origResolvedOptions =
          OrigDateTimeFormat.prototype.resolvedOptions;

        const wrappedResolvedOptions = function () {
          const result = origResolvedOptions.call(this);
          try {
            result.timeZone = PROFILE.timezone;
          } catch (_) {}
          return result;
        };

        hooked.add(wrappedResolvedOptions);
        replaceMethod(
          OrigDateTimeFormat.prototype,
          "resolvedOptions",
          wrappedResolvedOptions
        );
      }
    }

    // ---------- Block ServiceWorker registration ----------
    // ServiceWorker tidak punya DOM, jadi content script tidak bisa inject
    // spoofing ke dalamnya. Blokir registration agar probe SW (seperti
    // CreepJS ServiceWorkerGlobalScope) berhenti di "unsupported" bukannya
    // membocorkan UA/device asli.
    if (
      typeof ServiceWorkerContainer !== "undefined" &&
      ServiceWorkerContainer.prototype.register
    ) {
      const blockedRegister = function () {
        return Promise.reject(
          new DOMException(
            "ServiceWorker disabled by antidetect policy",
            "NotSupportedError"
          )
        );
      };
      hooked.add(blockedRegister);
      replaceMethod(
        ServiceWorkerContainer.prototype,
        "register",
        blockedRegister
      );
    }
  }

  const pageScript = `(${installSpoof.toString()})(${JSON.stringify(profile)});`;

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
      console.error("Antidetect: gagal injeksi spoof", e2);
    }
  }
})();
