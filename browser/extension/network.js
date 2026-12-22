"use strict";

(() => {
  const channel = "ai-task-list-web-data-v1";
  const idPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
  const originalFetch = window.fetch;
  let enabled = false;
  let revision = 0;
  const counts = {};
  function count(key) { counts[key] = Math.min(1000000, (counts[key] || 0) + 1); }
  function report() {
    if (enabled) window.postMessage({ channel, type: "captureDiagnostics", counts: { ...counts } }, location.origin);
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin ||
        event.data?.channel !== channel || event.data.type !== "configure") return;
    const next = event.data.enabled === true;
    if (next !== enabled) { enabled = next; revision++; }
  });

  function summarize(item) {
    const id = item?.conversation_id ?? item?.id;
    if (!idPattern.test(id ?? "") || item.is_temporary_chat === true) return null;
    const task = { id, state: "metadata", title: typeof item.title === "string" ? item.title.slice(0, 300) : "" };
    // Unknown and absent statuses carry metadata only. They do not mean "read".
    if ([3, 5, 6, 7].includes(item.async_status)) task.state = "inProgress";
    if (item.async_status === 4) task.state = "completedUnread";
    if (item.async_status === 0) task.state = "idle";
    if (item.conversation_origin === "tpp" || item.trial_conversation_type === "work") task.source = "Work";

    const visited = new Set();
    let node = item.mapping?.[item.current_node];
    while (node && visited.size < 1000 && !visited.has(node.id)) {
      visited.add(node.id);
      if (node.message?.author?.role === "assistant") {
        const metadata = node.message.metadata;
        if (typeof metadata?.model_slug === "string") task.model = metadata.model_slug.slice(0, 100);
        const effort = metadata?.reasoning_effort ?? metadata?.thinking_effort;
        if (typeof effort === "string") task.effort = effort.slice(0, 40);
        if (task.model || task.effort) break;
      }
      node = item.mapping?.[node.parent];
    }
    return task;
  }

  async function capture(response, url, kind, requestRevision) {
    if (!enabled || requestRevision !== revision || !response.ok ||
        !response.headers.get("content-type")?.includes("application/json")) return;
    const copy = response.clone();
    const reader = copy.body.getReader();
    const chunks = [];
    let bytes = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.byteLength;
        if (bytes > 8 * 1024 * 1024 || !enabled || requestRevision !== revision) {
          if (bytes > 8 * 1024 * 1024) { count("oversizedResponses"); report(); }
          reader.cancel().catch(() => {});
          return;
        }
        chunks.push(part.value);
      }
      const buffer = new Uint8Array(bytes);
      let offset = 0;
      for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength; }
      const payload = JSON.parse(new TextDecoder().decode(buffer));
      const data = payload?.conversation ?? payload?.data ?? payload;
      count("jsonResponses");
      if (kind === "detail") count("detailResponses");
      if (data?.mapping && data.current_node) count("mappingResponses");
      const items = Array.isArray(data?.items) ? data.items : [{ ...data,
        id: data?.conversation_id ?? data?.id ?? url.pathname.split("/").pop() }];
      const tasks = items.slice(0, 100).map(summarize).filter(Boolean);
      if (tasks.some(task => task.model)) count("modelResponses");
      if (tasks.some(task => task.effort)) count("effortResponses");
      if (enabled && requestRevision === revision && tasks.length) {
        window.postMessage({ channel, type: "snapshot", tasks }, location.origin);
      }
    } catch { count("parseFailures"); }
    finally { reader.releaseLock(); report(); }
  }

  window.fetch = function (...args) {
    const requestRevision = revision;
    const result = originalFetch.apply(this, args);
    try {
        const input = args[0];
        const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, location.href);
        const method = String(args[1]?.method ?? input?.method ?? "GET").toUpperCase();
        if (method === "GET" && url.origin === location.origin && url.pathname.startsWith("/backend-api/")) {
          const kind = /^\/backend-api\/(?:f\/)?conversation\/[a-f\d-]{36}\/?$/.test(url.pathname) ? "detail" :
            /^\/backend-api\/(?:f\/)?(?:conversations|gizmos\/[^/]+\/conversations)\/?$/.test(url.pathname) ? "list" : "other";
          // Consent may finish loading after a request starts but before its response arrives.
          const startedEnabled = enabled;
          result.then(response => {
            if (!enabled || startedEnabled && requestRevision !== revision) return;
            count(kind + "Requests");
            report();
            if (kind !== "other") return capture(response, url, kind, revision);
          }).catch(() => {});
        }
      } catch { }
    return result;
  };
})();
