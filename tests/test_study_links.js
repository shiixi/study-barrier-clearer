const assert = require("assert");

require("../extension/study-links.js");

const { buildStudyLinksForQueries, buildExactStudyLinks } = globalThis.SBCStudyLinks;

const links = buildStudyLinksForQueries(
  [
    "GitHub：FastAPI middleware 示例",
    "官方文档：React useEffect",
    "词典：eigenvalue 中文释义",
    "B站：特征值 直观解释",
    "Stack Overflow：fetch failed",
  ],
  { maxLinks: 8 },
);

const labels = links.map((link) => link.label);
const urls = decodeURIComponent(links.map((link) => link.url).join("\n"));

assert.strictEqual(links.length, 5);
assert(labels.some((label) => label.startsWith("GitHub：FastAPI")));
assert(labels.some((label) => label.startsWith("官方文档：React")));
assert(labels.includes("词典：eigenvalue 中文释义"));
assert(labels.includes("B站：特征值 直观解释"));
assert(labels.includes("Stack Overflow：fetch failed"));
assert(urls.includes("site:github.com"));
assert(urls.includes("React useEffect 官方文档"));
assert(urls.includes("site:wiktionary.org"));
assert(urls.includes("site:stackoverflow.com"));
assert(!urls.includes("github.com/search"));

const untargetedLinks = buildStudyLinksForQueries(["GitHub FastAPI middleware 示例"], {
  includeSource: false,
});

assert.strictEqual(untargetedLinks[0].site, "Bing");
assert.strictEqual(untargetedLinks[0].query, "GitHub FastAPI middleware 示例");

const unknownTargetLinks = buildStudyLinksForQueries(["React: useEffect cleanup"], {
  includeSource: false,
});

assert.strictEqual(unknownTargetLinks[0].site, "Bing");
assert.strictEqual(unknownTargetLinks[0].query, "React: useEffect cleanup");

const exactLinks = buildExactStudyLinks("傅里叶变换");
assert(exactLinks.some((link) => link.site === "Google" && link.url.startsWith("https://www.google.com/search?")));

console.log("study links tests passed");
