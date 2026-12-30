import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, expect, test } from "vitest";
import rules from "../docs/RULES.json";

const root = fileURLToPath(new URL("../", import.meta.url));
function cli(args: string[]) {
  const { status, stdout, stderr, error } = spawnSync(process.execPath,
    ["--import", "tsx", "bin/learnkit.ts", ...args], { cwd: root, encoding: "utf8" });
  if (error) throw error;
  return { status, stdout, stderr };
}

const sample = ["audit", "examples/sample-course.json"];
const flawed = ["audit", "examples/flawed-course.json"];
const bad = ["audit-platform", "--dir", "tests/fixtures/platform-bad"];
const good = ["audit-platform", "--dir", "tests/fixtures/platform-good"];

const outputs: [string, string[]][] = [
  ["sample.txt", sample],
  ["sample.json", [...sample, "--json"]],
  ["flawed.txt", flawed],
  ["flawed.json", [...flawed, "--json"]],
  ["platform-bad.txt", bad],
  ["platform-bad.json", [...bad, "--json"]],
  ["platform-good.txt", good],
];

test.each(outputs)("matches %s", (file, args) => {
  const { stdout, stderr } = cli(args);
  expect(stderr).toBe("");
  const actual = file === "platform-bad.json"
    ? stdout.replace(JSON.stringify(join(root, bad[2])), '"<dir>"')
    : stdout;
  expect(actual).toBe(readFileSync(join(root, "tests/golden", file), "utf8"));
});

const temp = mkdtempSync(join(tmpdir(), "learnkit-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
const objectCourse = join(temp, "object.json");
const objective = JSON.parse(rules.rules.find(r => r.id === "OBJ-1")!.examples.after);
writeFileSync(objectCourse, JSON.stringify({
  objectivesByDomain: [{ domainName: "Models", objectives: [objective] }],
}));

const exits: [string[], number][] = [
  [sample, 0],
  [[...sample, "--json"], 0],
  [flawed, 1],
  [[...flawed, "--json"], 0], // KNOWN DEFECT, fixed in WP-03
  [bad, 1],
  [[...bad, "--json"], 0], // KNOWN DEFECT, fixed in WP-03
  [good, 0],
  [[...sample, "nosuch"], 0], // KNOWN DEFECT, fixed in WP-04
  [["audit", objectCourse], 1], // KNOWN DEFECT, fixed in WP-05 (uncaught exception also exits 1)
  [["audit", join(temp, "missing.json")], 2],
  [["audit", "docs/RULES.json"], 2],
  [["audit"], 0],
  [["unknown"], 2],
  [[], 0],
  [["help"], 0],
];

test.each(exits)("exit for %j is %i", (args, status) => {
  expect(cli(args).status).toBe(status);
});

test("rules --json matches the published rules", () => {
  const result = cli(["rules", "--json"]);
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual(rules);
});
