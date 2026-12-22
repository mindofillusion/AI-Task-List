"use strict";

(() => {
  const channel = "ai-task-list-web-data-v1";
  let enabled = false;
  let port;
  let seen = new Map();
  let preferenceChanged = false;

  function send(message) {
    try {
      if (!port) {
        port = chrome.runtime.connect({ name: "chatgpt-data" });
        const connected = port;
        port.onDisconnect.addListener(() => { if (port === connected) port = null; });
      }
      port.postMessage(message);
    } catch { port = null; }
  }

  function configure(preference) {
    enabled = preference.localRelayEnabled === true && preference.networkMetadataEnabled === true;
    window.postMessage({ channel, type: "configure", enabled }, location.origin);
    if (!enabled) {
      seen.clear();
      const previous = port;
      port = null;
      if (previous) previous.disconnect();
    }
  }

  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area !== "local") return;
    preferenceChanged = true;
    chrome.storage.local.get(["localRelayEnabled", "networkMetadataEnabled"]).then(configure).catch(() => {});
  });
  chrome.storage.local.get(["localRelayEnabled", "networkMetadataEnabled"]).then(preference => {
    if (!preferenceChanged) configure(preference);
  }).catch(() => {});

  window.addEventListener("message", (event) => {
    if (!enabled || event.source !== window || event.origin !== location.origin ||
        event.data?.channel !== channel) return;
    if (event.data.type === "captureDiagnostics") {
      send({ type: "captureDiagnostics", counts: event.data.counts });
      return;
    }
    if (event.data.type !== "snapshot" ||
        !Array.isArray(event.data.tasks) || event.data.tasks.length > 100) return;
    for (const task of event.data.tasks) {
      if (typeof task?.id !== "string") continue;
      const previous = seen.get(task.id);
      seen.delete(task.id);
      seen.set(task.id, { ...previous, ...task });
      if (seen.size > 100) seen.delete(seen.keys().next().value);
    }
    send([...seen.values()]);
  });
})();
