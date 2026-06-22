(function initStudyLinks(global) {
  const STUDY_SITES = {
    baidu: {
      label: "百度",
      className: "sbc-link-domestic",
      buildUrl: (query) => `https://www.baidu.com/s?wd=${encodeURIComponent(query)}`,
    },
    bilibili: {
      label: "B站",
      className: "sbc-link-domestic",
      buildUrl: (query) =>
        `https://search.bilibili.com/all?keyword=${encodeURIComponent(query)}`,
    },
    bing: {
      label: "Bing",
      className: "sbc-link-domestic",
      buildUrl: (query) => `https://www.bing.com/search?q=${encodeURIComponent(query)}`,
    },
    google: {
      label: "Google",
      className: "sbc-link-limited",
      buildUrl: (query) => `https://www.google.com/search?q=${encodeURIComponent(query)}`,
    },
    github: {
      label: "GitHub",
      className: "sbc-link-limited",
      buildUrl: (query) =>
        `https://github.com/search?q=${encodeURIComponent(query)}&type=repositories`,
    },
    stackoverflow: {
      label: "Stack Overflow",
      className: "sbc-link-limited",
      buildUrl: (query) => `https://stackoverflow.com/search?q=${encodeURIComponent(query)}`,
    },
    mdn: {
      label: "MDN",
      className: "sbc-link-limited",
      buildUrl: (query) =>
        `https://developer.mozilla.org/zh-CN/search?q=${encodeURIComponent(query)}`,
    },
    wikipedia: {
      label: "维基百科",
      className: "sbc-link-limited",
      buildUrl: (query) =>
        `https://zh.wikipedia.org/w/index.php?search=${encodeURIComponent(query)}`,
    },
    wiktionary: {
      label: "Wiktionary",
      className: "sbc-link-limited",
      buildUrl: (query) =>
        `https://en.wiktionary.org/w/index.php?search=${encodeURIComponent(query)}`,
    },
    source: {
      label: "查出处",
      className: "sbc-link-domestic",
      buildUrl: (query) =>
        `https://www.bing.com/search?q=${encodeURIComponent(`"${query}"`)}`,
    },
  };

  function formatStudyLinkLabel(site, query) {
    const normalizedQuery = String(query || "").trim();

    if (!normalizedQuery) {
      return site;
    }

    const displayQuery =
      normalizedQuery.length > 52 ? `${normalizedQuery.slice(0, 52)}...` : normalizedQuery;

    return `${site}：${displayQuery}`;
  }

  function buildStudyLink(siteKey, query, labelQuery) {
    const site = STUDY_SITES[siteKey];

    if (!site) {
      return null;
    }

    const normalizedQuery = String(labelQuery ?? query ?? "").trim();
    const searchQuery = String(query ?? normalizedQuery).trim();

    return {
      site: site.label,
      query: normalizedQuery,
      label: formatStudyLinkLabel(site.label, normalizedQuery),
      className: site.className,
      url: site.buildUrl(searchQuery),
    };
  }

  function dedupeQueries(queries) {
    const unique = [];
    const seen = new Set();

    for (const rawQuery of queries) {
      const query = String(rawQuery || "").trim();
      const key = query.toLowerCase();

      if (!query || seen.has(key)) {
        continue;
      }

      seen.add(key);
      unique.push(query);
    }

    return unique;
  }

  function dedupeLinks(links) {
    const seen = new Set();
    const result = [];

    for (const link of links) {
      if (!link?.url || seen.has(link.url)) {
        continue;
      }

      seen.add(link.url);
      result.push(link);
    }

    return result;
  }

  function classifyQueryIntent(query) {
    const text = String(query || "").toLowerCase();

    if (
      /github|stackoverflow|官方文档|api|代码|示例|报错|编程|python|javascript|typescript|rust|函数库|npm|包/.test(
        text,
      )
    ) {
      return "code";
    }

    if (
      /3blue1brown|3b1b|线性代数|微积分|几何|证明|定理|公式|例题|直观|动画讲解|数学/.test(text)
    ) {
      return "math";
    }

    if (/b站|视频|讲解|教程|课程/.test(text)) {
      return "video";
    }

    if (/词典|释义|英文|terminology|definition|wiki|维基|术语/.test(text)) {
      return "dictionary";
    }

    return "general";
  }

  function siteKeysForIntent(intent, isPrimary) {
    switch (intent) {
      case "code":
        return isPrimary ? ["github", "mdn", "stackoverflow"] : ["github", "mdn"];
      case "math":
        return isPrimary ? ["bilibili", "google", "wikipedia"] : ["bilibili", "wikipedia"];
      case "video":
        return isPrimary ? ["bilibili", "google"] : ["bilibili"];
      case "dictionary":
        return isPrimary ? ["wiktionary", "wikipedia", "baidu"] : ["wiktionary", "wikipedia"];
      default:
        return isPrimary ? ["bing", "bilibili", "wikipedia"] : ["bing", "bilibili"];
    }
  }

  function buildStudyLinksForQueries(searchQueries, options = {}) {
    const uniqueQueries = dedupeQueries(searchQueries);
    const links = [];
    const maxLinks = options.maxLinks ?? 6;

    uniqueQueries.slice(0, 3).forEach((query, index) => {
      const intent = classifyQueryIntent(query);
      const siteKeys = siteKeysForIntent(intent, index === 0);
      const perQueryLimit = index === 0 ? 3 : 1;

      for (const siteKey of siteKeys.slice(0, perQueryLimit)) {
        const link = buildStudyLink(siteKey, query);

        if (link) {
          links.push(link);
        }
      }
    });

    const primaryQuery = uniqueQueries[0];

    if (primaryQuery && options.includeSource !== false) {
      links.push(buildStudyLink("source", primaryQuery));
    }

    return dedupeLinks(links).slice(0, maxLinks);
  }

  function buildExactStudyLinks(text) {
    const normalizedText = String(text || "").trim();

    if (!normalizedText) {
      return [];
    }

    return dedupeLinks([
      buildStudyLink("bing", normalizedText),
      buildStudyLink("google", normalizedText),
      buildStudyLink("source", normalizedText, `"${normalizedText}"`),
      buildStudyLink("wikipedia", normalizedText),
      buildStudyLink("bilibili", normalizedText),
    ]).filter(Boolean);
  }

  global.SBCStudyLinks = {
    buildStudyLinksForQueries,
    buildExactStudyLinks,
    formatStudyLinkLabel,
    dedupeQueries,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
