#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const keywordRules = require("../extension/keyword-rules.js");

const repoRoot = path.resolve(__dirname, "..");
const defaultCasePath = path.join(repoRoot, "tests", "keyword-cases.json");
const args = process.argv.slice(2);
const optionsWithValues = new Set([
  "--case",
  "--debug-limit",
  "--weights",
  "--suite-names",
]);
const shouldPrintParams = args.includes("--params");
const shouldPrintDebug = args.includes("--debug");
const shouldPrintSummaryOnly = args.includes("--summary-only");
const requestedCaseId = getOptionValue(args, "--case");
const debugLimit = Number.parseInt(getOptionValue(args, "--debug-limit") || "80", 10);
const suiteWeights = parseList(getOptionValue(args, "--weights"));
const suiteNames = parseList(getOptionValue(args, "--suite-names"));
const casePathArgs = getPositionalArgs(args);

function getOptionValue(argv, optionName) {
  const optionIndex = argv.indexOf(optionName);

  if (optionIndex < 0) {
    return "";
  }

  return argv[optionIndex + 1] || "";
}

function getPositionalArgs(argv) {
  const positionals = [];

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (optionsWithValues.has(arg)) {
      index += 1;
      continue;
    }

    if (!arg.startsWith("--")) {
      positionals.push(arg);
    }
  }

  return positionals;
}

function parseList(value) {
  return value
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

function parseNonNegativeNumber(value, fallback) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) && numberValue >= 0
    ? numberValue
    : fallback;
}

function formatWeight(value) {
  if (Number.isInteger(value)) {
    return String(value);
  }

  return value.toFixed(2).replace(/\.?0+$/, "");
}

function formatPercent(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function toRelativePath(filePath) {
  return path.relative(repoRoot, filePath) || ".";
}

function readCases(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function buildSuites() {
  const inputPaths = casePathArgs.length > 0 ? casePathArgs : [defaultCasePath];
  const suites = inputPaths.map((casePathArg, index) => {
    const filePath = path.resolve(casePathArg);
    const cases = readCases(filePath);

    return {
      name: suiteNames[index] || inferSuiteName(filePath),
      filePath,
      weight: parseNonNegativeNumber(suiteWeights[index], 1),
      cases,
    };
  });

  if (!requestedCaseId) {
    return suites;
  }

  const matchingSuites = suites
    .map((suite) => ({
      ...suite,
      cases: suite.cases.filter((testCase) => testCase.id === requestedCaseId),
    }))
    .filter((suite) => suite.cases.length > 0);

  if (matchingSuites.length === 0) {
    console.error(`Case not found: ${requestedCaseId}`);
    process.exit(1);
  }

  return matchingSuites;
}

function inferSuiteName(filePath) {
  return path.basename(filePath, path.extname(filePath));
}

function includesTerm(actualTerms, term) {
  const lowerTerm = term.toLowerCase();
  return actualTerms.some((actualTerm) => actualTerm.toLowerCase() === lowerTerm);
}

function getCaseWeight(testCase) {
  return parseNonNegativeNumber(testCase.weight, 1);
}

function evaluateCase(testCase, suite) {
  const actualTerms = keywordRules.extractStudyTerms(testCase.input_text || "");
  const expectedTerms = Array.isArray(testCase.expected_terms)
    ? testCase.expected_terms
    : [];
  const badTerms = Array.isArray(testCase.bad_terms) ? testCase.bad_terms : [];
  const missingTerms = expectedTerms.filter((term) => !includesTerm(actualTerms, term));
  const unexpectedTerms = badTerms.filter((term) => includesTerm(actualTerms, term));
  const caseWeight = getCaseWeight(testCase);

  return {
    id: testCase.id,
    testCase,
    suiteName: suite.name,
    suiteWeight: suite.weight,
    caseWeight,
    effectiveWeight: suite.weight * caseWeight,
    actualTerms,
    missingTerms,
    unexpectedTerms,
    passed: missingTerms.length === 0 && unexpectedTerms.length === 0,
  };
}

function evaluateSuite(suite) {
  const results = suite.cases.map((testCase) => evaluateCase(testCase, suite));
  const failed = results.filter((result) => !result.passed);

  return {
    suite,
    results,
    failed,
    summary: summarizeResults(results),
  };
}

function summarizeResults(results) {
  const totalWeight = results.reduce(
    (total, result) => total + result.effectiveWeight,
    0,
  );
  const passedWeight = results.reduce(
    (total, result) =>
      result.passed ? total + result.effectiveWeight : total,
    0,
  );
  const passedCount = results.filter((result) => result.passed).length;

  return {
    totalCount: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    totalWeight,
    passedWeight,
    failedWeight: totalWeight - passedWeight,
    weightedPassRate: totalWeight === 0 ? 1 : passedWeight / totalWeight,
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

  if (result.effectiveWeight !== 1) {
    console.log(`  weight: ${formatWeight(result.effectiveWeight)}`);
  }
}

function printSuiteResult(suiteResult, showSuiteHeader) {
  const { suite, summary } = suiteResult;

  if (showSuiteHeader) {
    console.log("");
    console.log(
      `Suite ${suite.name} (${toRelativePath(suite.filePath)}, weight=${formatWeight(suite.weight)})`,
    );
  }

  if (!shouldPrintSummaryOnly) {
    for (const result of suiteResult.results) {
      printResult(result);
    }
  }

  console.log(
    `Suite summary: ${summary.passedCount}/${summary.totalCount} cases, weighted ${formatWeight(summary.passedWeight)}/${formatWeight(summary.totalWeight)} (${formatPercent(summary.weightedPassRate)})`,
  );
}

function printOverallSummary(suiteResults) {
  const allResults = suiteResults.flatMap((suiteResult) => suiteResult.results);
  const summary = summarizeResults(allResults);

  console.log("");
  console.log(
    `Overall keyword cases: ${summary.passedCount}/${summary.totalCount} passed`,
  );
  console.log(
    `Overall weighted score: ${formatWeight(summary.passedWeight)}/${formatWeight(summary.totalWeight)} (${formatPercent(summary.weightedPassRate)})`,
  );
}

function printFailureSummary(suiteResults) {
  const reasonRows = getFailureReasonRows(suiteResults);

  if (reasonRows.length === 0) {
    return;
  }

  console.log("");
  console.log("Weighted failure reasons:");

  for (const row of reasonRows) {
    console.log(
      `  ${row.reason}: ${formatWeight(row.weight)} (${row.examples.join("; ")})`,
    );
  }
}

function getFailureReasonRows(suiteResults) {
  const reasonMap = new Map();

  for (const suiteResult of suiteResults) {
    for (const result of suiteResult.failed) {
      addFailureReasons(reasonMap, result);
    }
  }

  return [...reasonMap.entries()]
    .map(([reason, data]) => ({
      reason,
      weight: data.weight,
      examples: data.examples.slice(0, 4),
    }))
    .sort((left, right) => right.weight - left.weight);
}

function addFailureReasons(reasonMap, result) {
  const analysis = keywordRules.analyzeStudyTerms(result.testCase.input_text || "");
  const issueCount = result.missingTerms.length + result.unexpectedTerms.length;
  const issueWeight = issueCount > 0
    ? result.effectiveWeight / issueCount
    : result.effectiveWeight;

  for (const term of result.missingTerms) {
    addFailureReason(
      reasonMap,
      classifyMissingTerm(analysis, term),
      issueWeight,
      `${result.id}:${term}`,
    );
  }

  for (const term of result.unexpectedTerms) {
    addFailureReason(
      reasonMap,
      "unexpected-selected",
      issueWeight,
      `${result.id}:${term}`,
    );
  }
}

function addFailureReason(reasonMap, reason, weight, example) {
  if (!reasonMap.has(reason)) {
    reasonMap.set(reason, {
      weight: 0,
      examples: [],
    });
  }

  const data = reasonMap.get(reason);
  data.weight += weight;

  if (data.examples.length < 4) {
    data.examples.push(example);
  }
}

function classifyMissingTerm(analysis, term) {
  const lowerTerm = term.toLowerCase();
  const matches = analysis.candidates.filter(
    (candidate) => candidate.term && candidate.term.toLowerCase() === lowerTerm,
  );

  if (matches.length === 0) {
    return "not-generated";
  }

  const selectedMatch = matches.find((candidate) => candidate.status === "selected");

  if (selectedMatch) {
    return "selected-but-missing";
  }

  const notSelectedMatch = matches.find(
    (candidate) => candidate.status === "not-selected",
  );

  if (notSelectedMatch) {
    return notSelectedMatch.reason || "not-selected";
  }

  const priorityReasons = [
    "weak-term",
    "not-independent-concept",
    "broken-chinese-slice",
    "covered-by-stronger-chinese",
    "covered-by-longer-better-candidate",
    "duplicate",
  ];

  for (const reason of priorityReasons) {
    if (matches.some((candidate) => candidate.reason === reason)) {
      return reason;
    }
  }

  return matches[0]?.reason || matches[0]?.status || "filtered";
}

function printDebugReport(testCase, limit, suiteName = "") {
  const analysis = keywordRules.analyzeStudyTerms(testCase.input_text || "");
  const expectedTerms = Array.isArray(testCase.expected_terms)
    ? testCase.expected_terms
    : [];
  const badTerms = Array.isArray(testCase.bad_terms) ? testCase.bad_terms : [];
  const watchedTerms = [...expectedTerms, ...badTerms];
  const watchedRows = watchedTerms.map((term) => {
    const exactMatches = analysis.candidates.filter(
      (candidate) => candidate.term.toLowerCase() === term.toLowerCase(),
    );
    const partialMatches = exactMatches.length > 0
      ? []
      : analysis.candidates.filter(
          (candidate) =>
            candidate.term &&
            (candidate.term.toLowerCase().includes(term.toLowerCase()) ||
              term.toLowerCase().includes(candidate.term.toLowerCase())),
        );

    return {
      term,
      matches: exactMatches.length > 0 ? exactMatches : partialMatches,
      matchType: exactMatches.length > 0 ? "exact" : "partial",
    };
  });

  console.log("");
  console.log(`DEBUG ${suiteName ? `${suiteName}/` : ""}${testCase.id}`);
  console.log(`  input: ${testCase.input_text || ""}`);
  console.log(`  selected: ${analysis.terms.join(", ") || "(none)"}`);
  console.log(
    `  counts: raw=${analysis.rawCandidateCount}, accepted=${analysis.acceptedCandidateCount}, uncovered=${analysis.uncoveredCandidateCount}, selected=${analysis.selectedCandidateCount}`,
  );

  if (watchedRows.length > 0) {
    console.log("");
    console.log("  watched terms:");

    for (const row of watchedRows) {
      if (row.matches.length === 0) {
        console.log(`    - ${row.term}: not generated`);
        continue;
      }

      const sampleMatches = row.matches.slice(0, 5);
      console.log(`    - ${row.term}: ${row.matchType} match`);

      for (const candidate of sampleMatches) {
        printCandidateDebugLine(candidate, "      ");
      }

      if (row.matches.length > sampleMatches.length) {
        console.log(`      ... ${row.matches.length - sampleMatches.length} more`);
      }
    }
  }

  console.log("");
  console.log(`  candidate trace (first ${limit}):`);

  for (const candidate of analysis.candidates.slice(0, limit)) {
    printCandidateDebugLine(candidate, "    ");
  }

  if (analysis.candidates.length > limit) {
    console.log(`    ... ${analysis.candidates.length - limit} more`);
  }
}

function printCandidateDebugLine(candidate, indent) {
  const score = candidate.score === null ? "-" : candidate.score;
  console.log(
    `${indent}${candidate.status.padEnd(12)} score=${String(score).padStart(2)} source=${candidate.source.padEnd(15)} range=${candidate.start}-${candidate.end} term=${candidate.term || "(empty)"} reason=${candidate.reason || "-"}`,
  );
}

function printDebugReports(suiteResults) {
  let printedDebugReport = false;
  const normalizedLimit = Number.isFinite(debugLimit) ? debugLimit : 80;
  const multipleSuites = suiteResults.length > 1;

  for (const suiteResult of suiteResults) {
    const failedIds = new Set(
      suiteResult.failed.map((result) => result.id),
    );
    const debugCases = requestedCaseId
      ? suiteResult.suite.cases
      : suiteResult.suite.cases.filter((testCase) => failedIds.has(testCase.id));

    for (const testCase of debugCases) {
      printDebugReport(
        testCase,
        normalizedLimit,
        multipleSuites ? suiteResult.suite.name : "",
      );
      printedDebugReport = true;
    }
  }

  if (!printedDebugReport) {
    console.log("");
    console.log("DEBUG skipped: no failed cases. Use --case <id> --debug to inspect a passing case.");
  }
}

const suites = buildSuites();
const suiteResults = suites.map(evaluateSuite);
const failed = suiteResults.flatMap((suiteResult) => suiteResult.failed);

if (shouldPrintParams) {
  const snapshot = keywordRules.getKeywordRulesSnapshot();
  console.log(JSON.stringify(snapshot.params, null, 2));
  console.log("");
}

for (const suiteResult of suiteResults) {
  printSuiteResult(suiteResult, suiteResults.length > 1);
}

if (shouldPrintDebug) {
  printDebugReports(suiteResults);
}

printOverallSummary(suiteResults);
printFailureSummary(suiteResults);

if (failed.length > 0) {
  process.exitCode = 1;
}
