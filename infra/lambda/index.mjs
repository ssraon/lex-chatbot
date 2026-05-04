import fs from "node:fs";
import path from "node:path";

const DATA_FILE = path.join(process.cwd(), "contribution_transactions.json");

let cache = null;

function toNumber(value) {
  const n = Number.parseFloat(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function normalizeZip(zip) {
  if (!zip) return "UNKNOWN";
  const first = String(zip).trim().split("-")[0];
  return first || "UNKNOWN";
}

function safeKey(value) {
  const v = String(value ?? "").trim();
  return v.length ? v : "UNKNOWN";
}

function aggregateTop(records, keyField) {
  const totals = new Map();

  for (const row of records) {
    const amount = toNumber(row.amount);
    if (!amount) continue;

    const key = keyField === "postal_code" ? normalizeZip(row.postal_code) : safeKey(row[keyField]);
    totals.set(key, (totals.get(key) || 0) + amount);
  }

  let winner = { key: "UNKNOWN", amount: 0 };
  for (const [key, amount] of totals.entries()) {
    if (amount > winner.amount) winner = { key, amount };
  }

  return winner;
}

function loadStats() {
  if (cache) return cache;

  const raw = fs.readFileSync(DATA_FILE, "utf8");
  const rows = JSON.parse(raw);

  if (!Array.isArray(rows)) {
    throw new Error("Expected JSON array in contribution_transactions.json");
  }

  cache = {
    topContributor: aggregateTop(rows, "donor_name"),
    topState: aggregateTop(rows, "state_cd"),
    topZip: aggregateTop(rows, "postal_code")
  };

  return cache;
}

function close(intentName, message) {
  return {
    sessionState: {
      dialogAction: { type: "Close" },
      intent: { name: intentName, state: "Fulfilled" }
    },
    messages: [{ contentType: "PlainText", content: message }]
  };
}

export const handler = async (event) => {
  const intentName = event?.sessionState?.intent?.name || "FallbackIntent";
  const stats = loadStats();

  if (intentName === "TopContributorIntent") {
    return close(
      intentName,
      `Top contributor is ${stats.topContributor.key} with total contributions of $${stats.topContributor.amount.toFixed(2)}.`
    );
  }

  if (intentName === "TopStateIntent") {
    return close(
      intentName,
      `Top contribution state is ${stats.topState.key} with total contributions of $${stats.topState.amount.toFixed(2)}.`
    );
  }

  if (intentName === "FilerDetailsIntent") {
    let rawFilerId = event?.sessionState?.intent?.slots?.FilerId?.value?.interpretedValue;
    if (!rawFilerId) {
       return close(intentName, "Please provide a valid Filer ID.");
    }
    
    // Convert to number or string matching dataset. Let's try matching as string.
    rawFilerId = String(rawFilerId).trim();

    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const rows = JSON.parse(raw);
    
    // Find first matching record
    const record = rows.find(r => String(r.filer_id) === rawFilerId);
    if (record) {
      return close(
        intentName,
        `Filer: ${record.filer_name}, Donor: ${record.donor_name}, Amount: ${Number.parseFloat(record.amount).toFixed(2)}`
      );
    } else {
      return close(
        intentName,
        `No details found for Filer ID ${rawFilerId}.`
      );
    }
  }

  if (intentName === "TopZipIntent") {
    return close(
      intentName,
      `Top contribution ZIP code is ${stats.topZip.key} with total contributions of $${stats.topZip.amount.toFixed(2)}.`
    );
  }

  return close(
    intentName,
    "I can help with: top contributor, top contribution state, and top contribution ZIP code."
  );
};
