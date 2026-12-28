// Writes data/studies.csv, data/studies.json and data/surveys.csv from the page's data files.
// Run with: node scripts/export-data.mjs
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadData, root } from "./load-data.mjs";

const { studies, surveys } = loadData();

const VER = ["retrained_reference", "membership_inference", "inversion_or_extraction", "hypothesis_test", "recovery_test",
  "backdoor_or_planted_signal", "proof_or_certificate", "audit_log_or_lineage", "retained_utility", "efficiency"];
const ACC = ["needs_retained_data", "needs_forget_data", "needs_training_time_preparation", "needs_training_history"];
const EVA = ["compares_with_retrained_reference", "adaptive_or_worst_case_attack", "public_code", "operational_deployment"];

const cell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csv = (rows) => rows.map((r) => r.map(cell).join(",")).join("\n") + "\n";

const head = ["id", "record_id", "route", "coding", "title", "authors", "year", "venue", "publication", "url", "study_type", "intent", "mechanism", "mechanism_other",
  "guarantee_tier", "guarantee_stated", "context", ...VER.map((k) => "ver_" + k), ...ACC.map((k) => "acc_" + k), ...EVA.map((k) => "eval_" + k)];
const rows = studies.map((s) => [s.id, s.cid, s.route, s.coding, s.title, s.authors.split(";").map((a) => a.trim()).join("; "), s.year, s.venue, s.pub, s.url, s.type,
  s.intent || "not applicable (no method proposed)", s.mech, s.mechOther || "", s.tier, s.stated || "", s.ctx, ...s.ver, ...s.acc, ...s.eva]);
writeFileSync(join(root, "data", "studies.csv"), csv([head, ...rows]));

const json = studies.map((s) => ({
  id: s.id, record_id: s.cid, route: s.route, coding: s.coding, title: s.title, authors: s.authors.split(";").map((a) => a.trim()).filter(Boolean), year: +s.year, venue: s.venue,
  publication: s.pub, url: s.url, study_type: s.type,
  intent: { code: s.intent || "not applicable (no method proposed)", quote: s.intentQ || "", location: s.intentL || "" },
  mechanism: { code: s.mech, other: s.mechOther || "", quote: s.mechQ || "", location: s.mechL || "" },
  guarantee: { tier: s.tier, quote: s.tierQ || "", location: s.tierL || "", stated: s.stated || "", stated_location: s.statedL || "" },
  context: { code: s.ctx, quote: s.ctxQ || "", location: s.ctxL || "" },
  verification: Object.fromEntries(VER.map((k, i) => [k, !!s.ver[i]])),
  access: Object.fromEntries(ACC.map((k, i) => [k, !!s.acc[i]])),
  evaluation: Object.fromEntries(EVA.map((k, i) => [k, !!s.eva[i]])),
}));
writeFileSync(join(root, "data", "studies.json"), JSON.stringify(json, null, 2) + "\n");

const crit = surveys.criteria.map((c) => c.split(" ")[0]);
const sh = ["survey", ...surveys.criteria];
const sr = surveys.surveys.map((s) => [s.name, ...s.cells.map((c) => c.c)]);
writeFileSync(join(root, "data", "surveys.csv"), csv([sh, ...sr]));

console.log(`Wrote ${rows.length} studies and ${sr.length} survey rows (${crit.join(", ")}).`);
