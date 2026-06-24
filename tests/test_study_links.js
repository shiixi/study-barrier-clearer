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
assert(labels.some((label) => label.startsWith("Bing：GitHub")));
assert(labels.some((label) => label.startsWith("官方文档：React")));
assert(labels.includes("词典：eigenvalue"));
assert(labels.includes("B站：特征值"));
assert(labels.includes("Bing：Stack Overflow：fetch"));
assert(!urls.includes("site:github.com"));
assert(urls.includes("React useEffect 官方文档"));
assert(urls.includes("site:wiktionary.org"));
assert(!urls.includes("site:stackoverflow.com"));
assert(!urls.includes("github.com/search"));

const untargetedLinks = buildStudyLinksForQueries(["GitHub FastAPI middleware 示例"], {
  includeSource: false,
});

assert.strictEqual(untargetedLinks[0].site, "Bing");
assert.strictEqual(untargetedLinks[0].query, "GitHub FastAPI");

const unknownTargetLinks = buildStudyLinksForQueries(["React: useEffect cleanup"], {
  includeSource: false,
});

assert.strictEqual(unknownTargetLinks[0].site, "Bing");
assert.strictEqual(unknownTargetLinks[0].query, "React: useEffect");

const exactLinks = buildExactStudyLinks("傅里叶变换");
assert.deepStrictEqual(exactLinks.map((link) => link.site), ["Bing", "查出处"]);

const literalTargetLinks = buildStudyLinksForQueries([
  "目标：B站 科技强国 含义",
  "目标：词典 科技强国 定义",
], { maxLinks: 4 });

assert.strictEqual(literalTargetLinks[0].site, "B站");
assert.strictEqual(literalTargetLinks[0].query, "科技强国");
assert.strictEqual(literalTargetLinks[1].site, "词典");
assert.strictEqual(literalTargetLinks[1].query, "科技强国");

const missingColonLinks = buildStudyLinksForQueries(["B站 科技革命 历史"], { maxLinks: 2 });
assert.strictEqual(missingColonLinks[0].site, "B站");
assert.strictEqual(missingColonLinks[0].query, "科技革命");

const singleTermLinks = buildStudyLinksForQueries([
  "B站：第二类曲面积分 dS法 投影法 对比",
  "B站：斯托克斯公式 单位法向量 方向",
  "React useEffect cleanup 教程",
], { maxLinks: 3 });

assert.strictEqual(singleTermLinks[0].query, "第二类曲面积分");
assert.strictEqual(singleTermLinks[1].query, "斯托克斯公式");
assert.strictEqual(singleTermLinks[2].query, "React useEffect");

const directUrlLinks = buildStudyLinksForQueries([
  "中国政府网：https://www.gov.cn/zhengce/2023-09/08/content_6902819.htm",
], { maxLinks: 2 });

assert.strictEqual(directUrlLinks[0].label, "中国政府网");
assert.strictEqual(
  directUrlLinks[0].url,
  "https://www.gov.cn/zhengce/2023-09/08/content_6902819.htm",
);

const placeholderUrlLinks = buildStudyLinksForQueries([
  "标题：https://zh.wikipedia.org/wiki/%E6%8A%95%E5%BD%B1%E6%B3%95",
  "资料名：https://baike.baidu.com/item/%E6%8A%95%E5%BD%B1%E6%B3%95",
], { maxLinks: 2 });

assert.strictEqual(placeholderUrlLinks[0].label, "维基百科");
assert.strictEqual(
  placeholderUrlLinks[0].url,
  "https://zh.wikipedia.org/wiki/%E6%8A%95%E5%BD%B1%E6%B3%95",
);
assert.strictEqual(placeholderUrlLinks[1].label, "百度百科");

console.log("study links tests passed");
