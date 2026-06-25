const assert = require("assert");

require("../extension/study-links.js");

const { buildStudyLinksForQueries, buildExactStudyLinks } = globalThis.SBCStudyLinks;

const links = buildStudyLinksForQueries(
  [
    "百度：拉格朗日乘数法",
    "谷歌：weighted AM-GM",
    "知乎：特征值",
    "B站：第二类曲面积分",
    "GitHub：FastAPI middleware",
    "剑桥词典：eigenvalue",
    "维基百科：Fourier transform",
    "3Blue1Brown：eigenvalues",
    "学术论文：PageRank",
    "官方文档：React useEffect",
    "Stack Overflow：fetch failed",
    "Bing：隐函数定理",
  ],
  { maxLinks: 20 },
);

const bySite = Object.fromEntries(links.map((link) => [link.site, link]));
const decodedUrls = Object.fromEntries(links.map((link) => [link.site, decodeURIComponent(link.url)]));

assert.strictEqual(links.length, 12);
assert(decodedUrls["百度"].includes("baidu.com/s?wd=拉格朗日乘数法"));
assert(decodedUrls["谷歌"].includes("google.com/search?q=weighted"));
assert(decodedUrls["知乎"].includes("zhihu.com/search?type=content&q=特征值"));
assert(decodedUrls["B站"].includes("search.bilibili.com/all?keyword=第二类曲面积分"));
assert(decodedUrls["GitHub"].includes("github.com/search?q=FastAPI"));
assert(decodedUrls["剑桥词典"].includes("dictionary.cambridge.org/search/english/direct/?q=eigenvalue"));
assert(decodedUrls["维基百科"].includes("zh.wikipedia.org/w/index.php?search=Fourier"));
assert(decodedUrls["3Blue1Brown"].includes("search.bilibili.com/all?keyword=3Blue1Brown eigenvalues"));
assert(decodedUrls["学术论文"].includes("xueshu.baidu.com/s?wd=PageRank"));
assert(decodedUrls["官方文档"].includes("React 官方文档 official documentation"));
assert(decodedUrls["Stack Overflow"].includes("stackoverflow.com/search?q=fetch"));
assert(decodedUrls["Bing"].includes("bing.com/search?q=隐函数定理"));
assert.strictEqual(bySite["GitHub"].query, "FastAPI");

const leadingTargetLinks = buildStudyLinksForQueries([
  "维基百科 Fourier transform",
  "3blue1brown neural networks",
], { maxLinks: 4 });

assert.strictEqual(leadingTargetLinks[0].site, "维基百科");
assert(decodeURIComponent(leadingTargetLinks[0].url).includes("zh.wikipedia.org/w/index.php?search=Fourier"));
assert.strictEqual(leadingTargetLinks[1].site, "3Blue1Brown");
assert(decodeURIComponent(leadingTargetLinks[1].url).includes("search.bilibili.com/all?keyword=3Blue1Brown neural"));

const fallbackLinks = buildStudyLinksForQueries(["React: useEffect cleanup"], { maxLinks: 2 });

assert.strictEqual(fallbackLinks[0].site, "Bing");
assert.strictEqual(fallbackLinks[0].query, "React");

const defaultLimitLinks = buildStudyLinksForQueries([
  "百度：A",
  "Bing：B",
  "B站：C",
  "知乎：D",
  "GitHub：E",
  "谷歌：F",
]);

assert.strictEqual(defaultLimitLinks.length, 5);

const directUrlLinks = buildStudyLinksForQueries([
  "中国政府网：https://www.gov.cn/zhengce/2023-09/08/content_6902819.htm",
  "标题：https://zh.wikipedia.org/wiki/%E6%8A%95%E5%BD%B1%E6%B3%95",
], { maxLinks: 4 });

assert.strictEqual(directUrlLinks[0].label, "中国政府网");
assert.strictEqual(
  directUrlLinks[0].url,
  "https://www.gov.cn/zhengce/2023-09/08/content_6902819.htm",
);
assert.strictEqual(directUrlLinks[1].label, "维基百科");

const exactLinks = buildExactStudyLinks("傅里叶变换");
assert.deepStrictEqual(exactLinks.map((link) => link.site), ["Bing", "查出处"]);

console.log("study links tests passed");
