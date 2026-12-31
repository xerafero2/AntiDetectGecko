let currentProfile = null;
let port = null;

function connectPort() {
  try {
    port = browser.runtime.connectNative("fingerprint_bridge");

    port.onMessage.addListener((message) => {
      if (message && message.type === "SET_PROFILE" && message.profile) {
        currentProfile = message.profile;
        browser.storage.local.set({ fp: currentProfile });
      }
    });

    port.onDisconnect.addListener(() => {
      port = null;
      setTimeout(connectPort, 500);
    });

    port.postMessage({ type: "GET_PROFILE" });
  } catch (e) {
    setTimeout(connectPort, 1000);
  }
}

connectPort();

browser.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    if (!currentProfile) return;

    const headers = details.requestHeaders;
    for (const header of headers) {
      if (header.name.toLowerCase() === "user-agent") {
        header.value = currentProfile.userAgent;
      }
    }
    return { requestHeaders: headers };
  },
  { urls: ["<all_urls>"] },
  ["blocking", "requestHeaders"]
);

browser.runtime.onMessage.addListener((message) => {
  if (message && message.type === "GET_PROFILE") {
    return Promise.resolve(currentProfile);
  }
  return undefined;
});
