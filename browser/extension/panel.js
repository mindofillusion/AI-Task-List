"use strict";

const french = chrome.i18n.getUILanguage().toLowerCase().startsWith("fr");
const strings = french ? {
  disclosure: "Si vous activez le suivi, l’extension lit les titres, les identifiants et les indicateurs d’activité affichés dans la barre latérale de ChatGPT. Elle les transmet au collecteur AI Task List sur ce PC pour le widget iCUE. L’éditeur ne reçoit aucune donnée de conversation.",
  enable: "Activer le suivi local",
  disable: "Désactiver le suivi local",
  paused: "Suivi désactivé.",
  active: "Suivi actif.",
  waiting: "Suivi actif. Gardez un onglet ChatGPT connecté avec sa barre latérale ouverte.",
  error: "L’état du suivi est momentanément indisponible.",
  inProgress: "En cours",
  completedUnread: "Terminé, non lu",
  tasks: "Activité ChatGPT",
  help: "Installation sous Windows et confidentialité"
} : {
  disclosure: document.getElementById("disclosure").textContent,
  enable: "Enable local tracking",
  disable: "Disable local tracking",
  paused: "Tracking is off.",
  active: "Tracking is on.",
  waiting: "Tracking is on. Keep a signed-in ChatGPT tab open with its sidebar visible.",
  error: "Tracking status is temporarily unavailable.",
  inProgress: "In progress",
  completedUnread: "Completed, unread",
  tasks: "ChatGPT activity",
  help: "Windows setup and privacy"
};
const toggle = document.getElementById("toggle");
const status = document.getElementById("status");
const tasks = document.getElementById("tasks");
const networkToggle = document.getElementById("network-toggle");
const networkStatus = document.getElementById("network-status");
const networkStrings = french ? {
  disclosure: "L’enrichissement expérimental examine les réponses JSON de conversation déjà reçues par cet onglet ChatGPT. Seuls les titres, les états, le modèle et l’effort disponibles sont transmis au collecteur. Le texte des échanges est écarté après examen.",
  enable: "Activer l’enrichissement expérimental",
  disable: "Désactiver l’enrichissement expérimental",
  active: "Enrichissement actif. Rechargez ChatGPT pour observer ses prochaines réponses JSON.",
  paused: "Enrichissement désactivé."
} : {
  disclosure: document.getElementById("network-disclosure").textContent,
  enable: "Enable experimental enrichment",
  disable: "Disable experimental enrichment",
  active: "Enrichment is on. Reload ChatGPT to observe its next JSON responses.",
  paused: "Enrichment is off."
};
document.getElementById("network-disclosure").textContent = networkStrings.disclosure;
document.documentElement.lang = french ? "fr" : "en";
document.getElementById("disclosure").textContent = strings.disclosure;
document.getElementById("help").textContent = strings.help;
tasks.setAttribute("aria-label", strings.tasks);
let enabled = false;
let networkEnabled = false;
let changeInProgress = false;
let rendered = "";

async function refresh() {
  if (changeInProgress) return;
  try {
    const preference = await chrome.storage.local.get(["localRelayEnabled", "networkMetadataEnabled"]);
    if (changeInProgress) return;
    enabled = preference.localRelayEnabled === true;
    networkEnabled = preference.networkMetadataEnabled === true;
    networkToggle.disabled = !enabled;
    networkToggle.textContent = networkEnabled ? networkStrings.disable : networkStrings.enable;
    networkStatus.textContent = enabled && networkEnabled ? networkStrings.active : networkStrings.paused;
    toggle.textContent = enabled ? strings.disable : strings.enable;
    toggle.disabled = false;
    const rows = enabled ? await chrome.runtime.sendMessage({ type: "visibleTasks" }) : [];
    if (changeInProgress) return;
    const key = JSON.stringify(rows);
    if (key !== rendered) {
      rendered = key;
      tasks.replaceChildren(...rows.map(({ title, state, model, effort }) => {
        const row = document.createElement("li");
        row.textContent = [title, strings[state], model, effort].filter(Boolean).join(" · ");
        return row;
      }));
      tasks.hidden = rows.length === 0;
    }
    const message = !enabled ? strings.paused : rows.length ? strings.active : strings.waiting;
    if (status.textContent !== message) status.textContent = message;
  } catch {
    status.textContent = strings.error;
  }
}

toggle.addEventListener("click", async () => {
  changeInProgress = true;
  toggle.disabled = true;
  try {
    await chrome.storage.local.set({ localRelayEnabled: !enabled });
  } catch {
    status.textContent = strings.error;
    return;
  } finally {
    changeInProgress = false;
    toggle.disabled = false;
  }
  await refresh();
});

networkToggle.addEventListener("click", async () => {
  changeInProgress = true;
  networkToggle.disabled = true;
  try {
    await chrome.storage.local.set({ networkMetadataEnabled: !networkEnabled });
  } catch {
    networkStatus.textContent = strings.error;
  } finally {
    changeInProgress = false;
    await refresh();
  }
});

refresh();
setInterval(refresh, 1500);
