(function initStudyLinks(global) {
  const SEARCH_TARGETS = {
    bing: {
      label: "Bing",
      aliases: ["bing", "必应"],
      className: "sbc-link-domestic",
      url: (query) => `https://www.bing.com/search?q=${encodeURIComponent(query)}`,
    },
    baidu: {
      label: "百度",
      aliases: ["百度"],
      className: "sbc-link-domestic",
      url: (query) => `https://www.baidu.com/s?wd=${encodeURIComponent(query)}`,
    },
    google: {
      label: "谷歌",
      aliases: ["google", "谷歌"],
      className: "sbc-link-limited",
      url: (query) => `https://www.google.com/search?q=${encodeURIComponent(query)}`,
    },
    zhihu: {
      label: "知乎",
      aliases: ["知乎"],
      className: "sbc-link-domestic",
      url: (query) => `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(query)}`,
    },
    bilibili: {
      label: "B站",
      aliases: ["b站", "bilibili", "哔哩哔哩"],
      className: "sbc-link-domestic",
      url: (query) => `https://search.bilibili.com/all?keyword=${encodeURIComponent(query)}`,
    },
    github: {
      label: "GitHub",
      aliases: ["github"],
      className: "sbc-link-limited",
      url: (query) => `https://github.com/search?q=${encodeURIComponent(query)}`,
    },
    cambridge: {
      label: "剑桥词典",
      aliases: ["剑桥词典", "cambridge", "cambridge dictionary"],
      className: "sbc-link-limited",
      url: (query) => `https://dictionary.cambridge.org/search/english/direct/?q=${encodeURIComponent(query)}`,
    },
    wikipedia: {
      label: "维基百科",
      aliases: ["维基百科", "维基", "wikipedia"],
      className: "sbc-link-limited",
      url: (query) => `https://zh.wikipedia.org/w/index.php?search=${encodeURIComponent(query)}`,
    },
    three_blue_one_brown: {
      label: "3Blue1Brown",
      aliases: ["3blue1brown", "3b1b", "3bluebrown"],
      className: "sbc-link-domestic",
      url: (query) => `https://search.bilibili.com/all?keyword=${encodeURIComponent(`3Blue1Brown ${query}`)}`,
    },
    papers: {
      label: "学术论文",
      aliases: ["学术论文", "论文", "相关学术论文", "google scholar", "谷歌学术"],
      className: "sbc-link-domestic",
      url: (query) => `https://xueshu.baidu.com/s?wd=${encodeURIComponent(query)}`,
    },
    official_docs: {
      label: "官方文档",
      aliases: ["官方文档", "官方资料", "官方"],
      className: "sbc-link-limited",
      url: (query) => `https://www.google.com/search?q=${encodeURIComponent(`${query} 官方文档 official documentation`)}`,
    },
    stackoverflow: {
      label: "Stack Overflow",
      aliases: ["stackoverflow", "stack overflow"],
      className: "sbc-link-limited",
      url: (query) => `https://stackoverflow.com/search?q=${encodeURIComponent(query)}`,
    },
  };

  const TARGET_ALIASES = buildTargetAliasMap(SEARCH_TARGETS);

  function buildStudyLinksForQueries(searchQueries, options = {}) {
    const maxLinks = options.maxLinks ?? 5;
    const parsedQueries = dedupeQueries(searchQueries).map(parseSearchQuery);
    const links = parsedQueries.map(buildTargetLink);

    return dedupeLinks(links).slice(0, maxLinks);
  }

  function buildExactStudyLinks(text) {
    const query = normalizeSearchTerm(text);

    if (!query) {
      return [];
    }

    return dedupeLinks([
      buildTargetLink({ target: "bing", query }),
      buildSourceLink(query, `"${query}"`),
    ]);
  }

  function parseSearchQuery(rawQuery) {
    const text = normalizeQuery(rawQuery);

    if (!text) {
      return null;
    }

    const directLink = parseDirectSearchLink(text);

    if (directLink) {
      return directLink;
    }

    const colonTarget = parseColonTarget(text);

    if (colonTarget) {
      return colonTarget;
    }

    const leadingTarget = parseLeadingTarget(text);

    if (leadingTarget) {
      return leadingTarget;
    }

    return { target: "bing", query: text };
  }

  function parseColonTarget(text) {
    const match = text.match(/^([^:：]{1,32})[:：]\s*(.+)$/);

    if (!match) {
      return null;
    }

    const target = resolveTarget(match[1]);
    const query = normalizeSearchTerm(match[2]);

    if (!target || !query) {
      return null;
    }

    return { target, query };
  }

  function parseLeadingTarget(text) {
    for (const [alias, target] of TARGET_ALIASES) {
      if (!startsWithTargetAlias(text, alias)) {
        continue;
      }

      const query = normalizeSearchTerm(text.slice(alias.length).replace(/^[:：\s]+/, ""));

      if (query) {
        return { target, query };
      }
    }

    return null;
  }

  function startsWithTargetAlias(text, alias) {
    const lowered = text.toLowerCase();

    if (!lowered.startsWith(alias)) {
      return false;
    }

    return lowered.length === alias.length || /^[:：\s]/.test(lowered.slice(alias.length, alias.length + 1));
  }

  function parseDirectSearchLink(text) {
    const match = text.match(/https?:\/\/[^\s<>"']+/i);

    if (!match) {
      return null;
    }

    const url = cleanDirectUrl(match[0]);

    if (!isSafeHttpUrl(url)) {
      return null;
    }

    const rawLabel = text.slice(0, match.index).replace(/[|:：\-\s]+$/, "").trim();
    const label = isPlaceholderDirectLabel(rawLabel) ? getDirectUrlLabel(url) : rawLabel || getDirectUrlLabel(url);

    return { url, label, query: label || url };
  }

  function buildTargetLink(parsed) {
    if (!parsed) {
      return null;
    }

    if (parsed.url) {
      return buildDirectStudyLink(parsed.label, parsed.url);
    }

    const target = SEARCH_TARGETS[parsed.target] || SEARCH_TARGETS.bing;
    const query = normalizeSearchTerm(parsed.query);

    if (!query) {
      return null;
    }

    return buildStudyLink(target.label, query, target.url(query), target.className);
  }

  function buildSourceLink(query, labelQuery = query) {
    return buildStudyLink(
      "查出处",
      normalizeQuery(labelQuery),
      SEARCH_TARGETS.bing.url(`"${query}"`),
      "sbc-link-domestic",
      labelQuery,
    );
  }

  function buildStudyLink(site, query, url, className, labelQuery = query) {
    const displayQuery = normalizeQuery(labelQuery);

    return {
      site,
      query: normalizeQuery(query),
      label: formatStudyLinkLabel(site, displayQuery),
      className,
      url,
    };
  }

  function buildDirectStudyLink(label, url) {
    const displayLabel = normalizeLabel(
      isPlaceholderDirectLabel(label) ? getDirectUrlLabel(url) : label || getDirectUrlLabel(url) || "打开资料",
    );

    return {
      site: displayLabel,
      query: "",
      label: displayLabel,
      className: getDirectLinkClassName(url),
      url,
    };
  }

  function buildTargetAliasMap(targets) {
    return Object.entries(targets)
      .flatMap(([target, config]) => config.aliases.map((alias) => [alias.toLowerCase(), target]))
      .sort((left, right) => right[0].length - left[0].length);
  }

  function resolveTarget(rawTarget) {
    return TARGET_ALIASES.find(([alias]) => alias === normalizeAlias(rawTarget))?.[1] || null;
  }

  function normalizeAlias(value) {
    return String(value || "").normalize("NFKC").trim().toLowerCase();
  }

  function normalizeQuery(value) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, 160);
  }

  function normalizeSearchTerm(value) {
    let term = normalizeQuery(value)
      .split(/[，,；;、|]+/)[0]
      .replace(/\s+(?:和|与|及|以及)\s+.*$/, "")
      .replace(/\s+(?:对比|比较|区别|差异|联系|关系|教程|证明|解释|含义)\b.*$/, "")
      .trim();

    if (!term) {
      return "";
    }

    const parts = term.split(/\s+/).filter(Boolean);
    return (parts[0] || "").replace(/[:：]+$/, "");
  }

  function normalizeLabel(value) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, 40);
  }

  function cleanDirectUrl(url) {
    return String(url || "").replace(/[，。；;、)）]+$/, "");
  }

  function isSafeHttpUrl(url) {
    try {
      const parsed = new URL(url);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  function getUrlHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  }

  function getDirectLinkClassName(url) {
    const host = getUrlHost(url);

    return /(^|\.)((bilibili|baidu|bing|zhihu|csdn|cnki|douban|qq|163)\.com|gov\.cn|edu\.cn)$/.test(host)
      ? "sbc-link-domestic"
      : "sbc-link-limited";
  }

  function isPlaceholderDirectLabel(label) {
    return /^(标题|链接|资料|资料名|站点名|真实站点名|网址|url)$/i.test(String(label || "").trim());
  }

  function getDirectUrlLabel(url) {
    const host = getUrlHost(url);

    if (/wikipedia\.org$/.test(host)) {
      return "维基百科";
    }

    if (/bilibili\.com$/.test(host)) {
      return "B站";
    }

    if (/gov\.cn$/.test(host)) {
      return "中国政府网";
    }

    return host;
  }

  function formatStudyLinkLabel(site, query) {
    const normalizedQuery = normalizeQuery(query);

    if (!normalizedQuery) {
      return site;
    }

    const displayQuery = normalizedQuery.length > 38 ? `${normalizedQuery.slice(0, 38)}...` : normalizedQuery;
    return `${site}：${displayQuery}`;
  }

  function dedupeQueries(queries) {
    const unique = [];
    const seen = new Set();

    for (const rawQuery of queries) {
      const query = normalizeQuery(rawQuery);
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

    for (const link of links.filter(Boolean)) {
      if (!link.url || seen.has(link.url)) {
        continue;
      }

      seen.add(link.url);
      result.push(link);
    }

    return result;
  }

  global.SBCStudyLinks = {
    buildStudyLinksForQueries,
    buildExactStudyLinks,
    formatStudyLinkLabel,
    dedupeQueries,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
