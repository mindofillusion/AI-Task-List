"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const extension = path.join(__dirname, "..", "browser", "extension");
const id = "00000000-1234-4abc-8abc-000000000044";
const source = name => fs.readFileSync(path.join(extension, name), "utf8");
const event = () => ({ addListener() {} });
const plain = value => JSON.parse(JSON.stringify(value));

test("a useful JSON title replaces New chat, and live sidebar state supersedes an old JSON state", () => {
  const context = vm.createContext({ chrome: {
    runtime: { getURL: value => "chrome-extension://test/" + value,
      onInstalled: event(), onMessage: event(), onConnect: event() },
    storage: { onChanged: event() }
  } });
  vm.runInContext(source("background.js"), context);
  for (const reversed of [false, true]) {
    context.rows = [
      [{ name: "chatgpt-sidebar" }, [{ id, title: "New chat", state: "inProgress" }]],
      [{ name: "chatgpt-data" }, [{ id, title: "Calcul des décimales de Pi", state: "metadata", model: "fixture-model" }]]
    ];
    if (reversed) context.rows.reverse();
    const [active] = plain(vm.runInContext("tabs.clear(); rows.forEach(([port, rows]) => tabs.set(port, rows)); mergeTasks()", context));
    assert.equal(active.title, "Calcul des décimales de Pi");
    assert.equal(active.state, "inProgress");
    assert.equal(active.model, "fixture-model");
  }
  context.rows = [
    [{ name: "chatgpt-sidebar" }, [{ id, state: "idle" }]],
    [{ name: "chatgpt-data" }, [{ id, title: "Calcul des décimales de Pi", state: "inProgress", model: "fixture-model" }]]
  ];
  const [read] = plain(vm.runInContext("tabs.clear(); rows.forEach(([port, rows]) => tabs.set(port, rows)); mergeTasks()", context));
  assert.equal(read.state, "idle");
  assert.equal(read.model, "fixture-model");
});

function captureHarness() {
  const listeners = new Map();
  const messages = [];
  const window = {
    fetch: async () => { throw new Error("Set response first"); },
    addEventListener(type, handler) { listeners.set(type, handler); },
    postMessage(message) { messages.push(plain(message)); }
  };
  let resolveResponse;
  window.fetch = () => new Promise(resolve => { resolveResponse = resolve; });
  const context = vm.createContext({ window, location: { origin: "https://chatgpt.com", href: "https://chatgpt.com/" },
    URL, TextDecoder, Uint8Array });
  vm.runInContext(source("network.js"), context);
  return {
    messages,
    fetch: (...args) => window.fetch(...args),
    respond(data) { resolveResponse(new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } })); },
    configure(enabled, origin = "https://chatgpt.com") {
      listeners.get("message")({ source: window, origin,
        data: { channel: "ai-task-list-web-data-v1", type: "configure", enabled } });
    }
  };
}

async function settle() {
  for (let i = 0; i < 10; i++) await new Promise(resolve => setImmediate(resolve));
}

function fixture() {
  return { conversation: { id, title: "Calcul des décimales de Pi", current_node: "answer", mapping: {
    answer: { id: "answer", parent: null, message: { author: { role: "assistant" },
      metadata: { model_slug: "fixture-model", thinking_effort: "high" },
      content: { parts: ["PRIVATE_RESPONSE_MUST_NOT_LEAVE_THE_PAGE"] } } }
  } } };
}

test("capture handles prefixed wrapped details and consent loaded during a request without altering the page response", async () => {
  const harness = captureHarness();
  const request = harness.fetch("/backend-api/f/conversation/" + id);
  harness.configure(true);
  harness.respond(fixture());
  const response = await request;
  assert.deepEqual(await response.json(), fixture());
  await settle();
  const snapshot = harness.messages.find(message => message.type === "snapshot");
  assert.deepEqual(snapshot?.tasks, [{ id, title: "Calcul des décimales de Pi", state: "metadata",
    model: "fixture-model", effort: "high" }]);
  assert.equal(JSON.stringify(harness.messages).includes("PRIVATE_RESPONSE_MUST_NOT_LEAVE_THE_PAGE"), false);
  const diagnostics = harness.messages.filter(message => message.type === "captureDiagnostics").at(-1).counts;
  assert.equal(diagnostics.detailRequests, 1);
  assert.equal(diagnostics.mappingResponses, 1);
  assert.equal(diagnostics.modelResponses, 1);
  assert.equal(diagnostics.effortResponses, 1);
});

test("capture stays off without consent, rejects forged origins and stops on revocation", async () => {
  const harness = captureHarness();
  harness.configure(true, "https://chatgpt.com.attacker.example");
  let request = harness.fetch("/backend-api/conversation/" + id);
  harness.respond(fixture());
  await request;
  await settle();
  assert.deepEqual(harness.messages, []);
  harness.configure(true);
  request = harness.fetch("/backend-api/conversation/" + id);
  harness.configure(false);
  harness.respond(fixture());
  await request;
  await settle();
  assert.deepEqual(harness.messages, []);
  harness.configure(true);
  request = harness.fetch("https://chatgpt.com.attacker.example/backend-api/conversation/" + id);
  harness.respond(fixture());
  await request;
  await settle();
  assert.deepEqual(harness.messages, []);
});

test("list updates preserve detail metadata without assuming an activity state", async () => {
  const messages = [];
  let handler;
  const window = { addEventListener(_type, callback) { handler = callback; }, postMessage() {} };
  const context = vm.createContext({ window, location: { origin: "https://chatgpt.com" }, chrome: {
    storage: { onChanged: event(), local: { get: async () => ({ localRelayEnabled: true, networkMetadataEnabled: true }) } },
    runtime: { connect: () => ({ onDisconnect: event(), postMessage: value => messages.push(plain(value)) }) }
  } });
  vm.runInContext(source("network-relay.js"), context);
  await settle();
  function send(task) { handler({ source: window, origin: "https://chatgpt.com", data: {
    channel: "ai-task-list-web-data-v1", type: "snapshot", tasks: [task]
  } }); }
  send({ id, state: "metadata", title: "Pi", model: "fixture-model", effort: "high" });
  send({ id, state: "metadata", title: "Calcul de Pi" });
  assert.deepEqual(messages.at(-1), [{ id, state: "metadata", title: "Calcul de Pi", model: "fixture-model", effort: "high" }]);
});
