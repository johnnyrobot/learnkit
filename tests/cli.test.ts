import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, expect, test } from "vitest";
import rules from "../docs/RULES.json";
import {
  IMPLEMENTED_PLATFORM_RULES, PLATFORM_CHECKS_BEYOND_FLAG,
  PLATFORM_ADJACENT_IDS, UNIMPLEMENTED_PLATFORM_RULES,
} from "../src/platform-rules";
import platform from "./golden/platform-bad.json";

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
  [[...flawed, "--json"], 1],
  [bad, 1],
  [[...bad, "--json"], 1],
  [good, 0],
  [[...sample, "nosuch"], 2],
  [[...sample, "nosuch", "--json"], 2],
  [["audit", objectCourse], 1],
  [["audit", join(temp, "missing.json")], 2],
  [["audit", "docs/RULES.json"], 2],
  [["audit"], 0],
  [["unknown"], 2],
  [[], 0],
  [["help"], 0],
];

test.each(exits)("exit for %j is %i", (args, status) => {
  const result = cli(args);
  expect(result.status).toBe(status);
  if (args.includes(objectCourse)) {
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("[SCHEMA]");
  }
});

test("rules --json matches the published rules", () => {
  const result = cli(["rules", "--json"]);
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual(rules);
});

test("platform findings use declared check IDs", () => {
  const checked = [
    ...IMPLEMENTED_PLATFORM_RULES,
    ...PLATFORM_CHECKS_BEYOND_FLAG,
    ...PLATFORM_ADJACENT_IDS,
  ];
  for (const { ruleId } of platform.findings) expect(checked).toContain(ruleId);
});

test("platform coverage accounts for every automatable platform rule", () => {
  const ids = rules.rules.filter(r => r.scope === "platform" && r.automatable).map(r => r.id);
  expect([...IMPLEMENTED_PLATFORM_RULES, ...UNIMPLEMENTED_PLATFORM_RULES].sort()).toEqual(ids.sort());
});
