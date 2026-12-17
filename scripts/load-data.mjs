// Loads the three data files the page uses (they assign to window.*) into plain objects.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadData() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of ["studies.js", "surveys.js", "paper.js"]) {
    vm.runInContext(readFileSync(join(root, "data", f), "utf8"), ctx, { filename: f });
  }
  return { studies: ctx.window.STUDIES, surveys: ctx.window.SURVEYS, paper: ctx.window.PAPER };
}
