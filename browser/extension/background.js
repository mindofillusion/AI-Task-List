"use strict";

const CHAT_ID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const priority = { metadata: -1, idle: 0, completedUnread: 1, inProgress: 2 };
const tabs = new Map();
const diagnostics = new Map();
let native;
let retry;
let revoked = 0;

function mergeTasks() {
  const tasks = new Map();
  const sidebarStates = new Map();
  const isPlaceholder = (title) => !title || /^(?:new chat|nouveau (?:chat|clavardage)|nouvelle conversation)$/i.test(title.trim());
  for (const [port, rows] of tabs) {
    for (const row of rows) {
      if (port.name === "chatgpt-sidebar") {
        const previous = sidebarStates.get(row.id);
        if (!previous || priority[row.state] > priority[previous]) sidebarStates.set(row.id, row.state);
      }
      const existing = tasks.get(row.id);
      if (!existing) { tasks.set(row.id, row); continue; }
      const state = priority[existing.state] <= priority[row.state] ? row.state : existing.state;
      const merged = { ...existing, ...row, state };
      if (isPlaceholder(row.title)) merged.title = existing.title || row.title;
      tasks.set(row.id, merged);
    }
  }
  // Live sidebar observations supersede an earlier JSON snapshot's activity state.
  for (const [id, state] of sidebarStates) tasks.get(id).state = state;
  return [...tasks.values()].slice(-100);
}

function disconnectNative() {
  clearTimeout(retry);
  retry = null;
  const connected = native;
  native = null;
  if (connected) connected.disconnect();
}

function publish() {
  const tasks = mergeTasks();
  if (!native && tasks.length === 0) return;
  if (!native) {
    native = chrome.runtime.connectNative("fr.pierrechevalier.ai_task_list");
    const connected = native;
    native.onDisconnect.addListener(() => {
      const error = chrome.runtime.lastError?.message;
      if (native !== connected) return;
      if (error) console.warn(error);
      native = null;
      if (tabs.size > 0 && !retry) {
        retry = setTimeout(() => { retry = null; publish(); }, 5000);
      }
    });
  }
  const capture = {};
  for (const values of diagnostics.values()) {
    for (const [key, count] of Object.entries(values)) capture[key] = (capture[key] || 0) + count;
  }
  native.postMessage({ tasks, capture });
}

const panelUrl = chrome.runtime.getURL("panel.html");
chrome.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
  if (reason === "install" || reason === "update" && previousVersion === "0.2.0") {
    chrome.tabs.create({ url: panelUrl }).catch(() => {});
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.networkMetadataEnabled && changes.networkMetadataEnabled.newValue !== true) {
    for (const port of tabs.keys()) {
      if (port.name === "chatgpt-data") { tabs.delete(port); port.disconnect(); }
    }
    if (!tabs.size) disconnectNative();
    else publish();
  }
  if (!changes.localRelayEnabled || changes.localRelayEnabled.newValue === true) return;
  revoked++;
  for (const port of tabs.keys()) port.disconnect();
  tabs.clear();
  diagnostics.clear();
  disconnectNative();
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url !== panelUrl || message?.type !== "visibleTasks") return;
  respond(mergeTasks().filter(({ state }) => !["idle", "metadata"].includes(state))
    .map(({ title, state, model, effort }) => ({ title, state, model, effort })));
});

chrome.runtime.onConnect.addListener((port) => {
  let origin;
  try { origin = new URL(port.sender.url).origin; } catch { return; }
  if (origin !== "https://chatgpt.com" || port.sender.frameId !== 0 || port.sender.tab?.incognito ||
      !["chatgpt-sidebar", "chatgpt-data"].includes(port.name)) return;
  tabs.set(port, []);
  port.onMessage.addListener(async (rows) => {
    const report = port.name === "chatgpt-data" && rows?.type === "captureDiagnostics";
    if (!report && (!Array.isArray(rows) || rows.length > 100)) return;
    const revision = revoked;
    const { localRelayEnabled, networkMetadataEnabled } = await chrome.storage.local.get(
      ["localRelayEnabled", "networkMetadataEnabled"]
    ).catch(() => ({}));
    if (localRelayEnabled !== true || revision !== revoked || !tabs.has(port)) return;
    if (port.name === "chatgpt-data" && networkMetadataEnabled !== true) return;
    if (report) {
      const values = {};
      for (const key of ["listRequests", "detailRequests", "otherRequests", "jsonResponses",
          "detailResponses", "mappingResponses", "modelResponses", "effortResponses", "parseFailures", "oversizedResponses"]) {
        const value = rows.counts?.[key];
        if (Number.isSafeInteger(value) && value >= 0 && value <= 1000000) values[key] = value;
      }
      diagnostics.set(port, values);
      publish();
      return;
    }
    const tasks = rows.flatMap((row) => {
      if (typeof row?.id !== "string" || !CHAT_ID.test(row.id)) return [];
      const id = row.id.toLowerCase();
      if (!Object.hasOwn(priority, row.state) || row.state === "metadata" && port.name !== "chatgpt-data") return [];
      if (["inProgress", "completedUnread"].includes(row.state) &&
          (typeof row.title !== "string" || !row.title.trim())) return [];
      const task = { id, state: row.state };
      if (typeof row.title === "string" && row.title.trim()) task.title = row.title.trim().slice(0, 300);
      if (port.name === "chatgpt-data") {
        if (row.source === "Work") task.source = "Work";
        if (typeof row.model === "string" && row.model.trim()) task.model = row.model.trim().slice(0, 100);
        if (typeof row.effort === "string" && row.effort.trim()) task.effort = row.effort.trim().slice(0, 40);
      }
      return [task];
    });
    tabs.set(port, tasks);
    publish();
  });
  port.onDisconnect.addListener(() => {
    tabs.delete(port);
    diagnostics.delete(port);
    if (!tabs.size) disconnectNative();
    else publish();
  });
});
