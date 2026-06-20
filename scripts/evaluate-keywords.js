#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const keywordRules = require("../extension/keyword-rules.js");

const repoRoot = path.resolve(__dirname, "..");
const defaultCasePath = path.join(repoRoot, "tests", "keyword-cases.json");
const casePath = process.argv[2]
  ? path.resolve(process.argv[2])
  : defaultCasePath;

function readCases(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function includesTerm(actualTerms, term) {
  const lowerTerm = term.toLowerCase();
  return actualTerms.some((actualTerm) => actualTerm.toLowerCase() === lowerTerm);
}

function evaluateCase(testCase) {
  const actualTerms = keywordRules.extractStudyTerms(testCase.input_text || "");
  const expectedTerms = Array.isArray(testCase.expected_terms)
    ? testCase.expected_terms
    : [];
  const badTerms = Array.isArray(testCase.bad_terms) ? testCase.bad_terms : [];
  const missingTerms = expectedTerms.filter((term) => !includesTerm(actualTerms, term));
  const unexpectedTerms = badTerms.filter((term) => includesTerm(actualTerms, term));

  return {
    id: testCase.id,
    actualTerms,
    missingTerms,
    unexpectedTerms,
    passed: missingTerms.length === 0 && unexpectedTerms.length === 0,
  };
}

function printResult(result) {
  const status = result.passed ? "PASS" : "FAIL";
  console.log(`${status} ${result.id}`);
  console.log(`  actual: ${result.actualTerms.join(", ") || "(none)"}`);

  if (result.missingTerms.length > 0) {
    console.log(`  missing: ${result.missingTerms.join(", ")}`);
  }

  if (result.unexpectedTerms.length > 0) {
    console.log(`  unexpected: ${result.unexpectedTerms.join(", ")}`);
  }
}

const cases = readCases(casePath);
const results = cases.map(evaluateCase);
const failed = results.filter((result) => !result.passed);

for (const result of results) {
  printResult(result);
}

console.log("");
console.log(`Keyword cases: ${results.length - failed.length}/${results.length} passed`);

if (failed.length > 0) {
  process.exitCode = 1;
}
