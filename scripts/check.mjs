// Checks that the data files load, that every study is complete, and that the counts quoted
// in the paper's text (data/paper.js -> numbers) and in the site's headlines match the coded studies.
// Run with: node scripts/check.mjs
import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadData, root } from "./load-data.mjs";

const { studies, surveys, paper } = loadData();
const errors = [];
const expect = (cond, msg) => { if (!cond) errors.push(msg); };

const NA = "not applicable (no method proposed)";
const METHOD = "proposes an unlearning method";
const FORMAL = new Set(["exact", "certified/distributional", "DP-bounded"]);
const TIERS = new Set(["exact", "certified/distributional", "DP-bounded", "approximate", "no formal guarantee", NA]);

const ids = new Set();
for (const s of studies) {
  expect(!ids.has(s.id), `duplicate study id ${s.id}`);
  ids.add(s.id);
  for (const k of ["title", "authors", "year", "type", "mech", "tier", "ctx"]) expect(s[k], `${s.id}: missing ${k}`);
  expect(TIERS.has(s.tier), `${s.id}: unknown tier ${s.tier}`);
  expect(Array.isArray(s.ver) && s.ver.length === 10, `${s.id}: ver must have 10 flags`);
  expect(Array.isArray(s.acc) && s.acc.length === 4, `${s.id}: acc must have 4 flags`);
  expect(Array.isArray(s.eva) && s.eva.length === 4, `${s.id}: eva must have 4 flags`);
  expect(!s.url || /^https?:\/\//.test(s.url), `${s.id}: url is not http(s)`);
}

const N = paper.numbers;
const methods = studies.filter((s) => s.type === METHOD);
const formal = (l) => l.filter((s) => FORMAL.has(s.tier)).length;
const byCtx = (c) => methods.filter((s) => s.ctx === c);
expect(studies.length === N.studies, `studies: ${studies.length} vs paper ${N.studies}`);
expect(methods.length === N.methods, `method studies: ${methods.length} vs paper ${N.methods}`);
expect(studies.length - methods.length === N.nomethods, `non-method studies differ from paper`);
for (const [key, ctx] of [["centralized", "centralized"], ["federated", "federated"], ["llm", "LLM/foundation-model"], ["generative", "generative/multimodal"]]) {
  const g = byCtx(ctx);
  expect(formal(g) === N[key][0] && g.length === N[key][1], `${key}: ${formal(g)} of ${g.length} vs paper ${N[key][0]} of ${N[key][1]}`);
}
const gm = methods.filter((s) => s.mech === "gradient manipulation");
expect(gm.length === N.gradient[0] && formal(gm) === N.gradient[1], `gradient manipulation: ${gm.length}, ${formal(gm)} formal vs paper ${N.gradient}`);
const rec = (l) => l.filter((s) => s.ver[4] === 1).length;
expect(rec(methods) === N.recovery_methods, `recovery tests in method studies: ${rec(methods)} vs paper ${N.recovery_methods}`);
expect(rec(studies.filter((s) => s.type !== METHOD)) === N.recovery_nomethods, `recovery tests in other studies differ from paper`);

// headlines written into index.html
const auditLog = studies.filter((s) => s.ver[7] === 1).length;
expect(auditLog === 1, `index.html says one study reports an audit log, the data has ${auditLog}`);
const largest = Math.max(...[...new Set(methods.map((s) => s.mech))].map((m) => methods.filter((s) => s.mech === m).length));
expect(gm.length === largest, `index.html calls gradient manipulation the largest family, but another family has ${largest} studies`);

expect(surveys.surveys.length === 16, `expected 15 surveys plus this paper, found ${surveys.surveys.length}`);
for (const s of surveys.surveys) expect(s.cells.length === surveys.criteria.length, `${s.name}: ${s.cells.length} cells`);
surveys.criteria.forEach((c, j) => {
  const full = surveys.surveys.filter((s) => s.name !== "This paper" && s.cells[j].c === "full").length;
  expect(full === surveys.fullCounts[j], `${c}: ${full} full vs stated ${surveys.fullCounts[j]}`);
});

for (const name of Object.keys(paper.figs)) expect(existsSync(join(root, "figures", name + ".png")), `missing figures/${name}.png`);
for (const f of ["studies.csv", "studies.json", "surveys.csv"]) expect(existsSync(join(root, "data", f)), `missing data/${f}; run node scripts/export-data.mjs`);

if (errors.length) {
  console.error(errors.map((e) => "  x " + e).join("\n"));
  console.error(`${errors.length} check(s) failed.`);
  process.exit(1);
}
console.log(`All checks passed: ${studies.length} studies, ${surveys.surveys.length} survey rows, ${Object.keys(paper.figs).length} figures.`);
