(function initStudyLinks(global) {
  const TARGETS = {
    "b站": { label: "B站", className: "sbc-link-domestic", direct: "bilibili" },
    bilibili: { label: "B站", className: "sbc-link-domestic", direct: "bilibili" },
    "百科": { label: "百科", className: "sbc-link-domestic", direct: "baike" },
    "百度百科": { label: "百科", className: "sbc-link-domestic", direct: "baike" },
    "官方文档": { label: "官方文档", className: "sbc-link-limited", queryPrefix: "官方文档" },
    "词典": { label: "词典", className: "sbc-link-limited", site: "wiktionary.org" },
    wiktionary: { label: "词典", className: "sbc-link-limited", site: "wiktionary.org" },
    "维基": { label: "维基百科", className: "sbc-link-limited", site: "wikipedia.org" },
    "维基百科": { label: "维基百科", className: "sbc-link-limited", site: "wikipedia.org" },
    wikipedia: { label: "维基百科", className: "sbc-link-limited", site: "wikipedia.org" },
    "查出处": { label: "查出处", className: "sbc-link-domestic", direct: "source" },
  };
  const TARGET_NAMES = Object.keys(TARGETS).sort((left, right) => right.length - left.length);

  function buildStudyLinksForQueries(searchQueries, options = {}) {
    const parsedQueries = dedupeQueries(searchQueries).map(parseSearchQuery);
    const links = [];
    const maxLinks = options.maxLinks ?? 3;

    for (const parsed of parsedQueries) {
      if (links.length >= maxLinks) {
        break;
      }

      if (parsed.url) {
        links.push(buildDirectStudyLink(parsed.label, parsed.url));
      } else {
        links.push(buildTargetLink(resolveTarget(parsed.target), parsed.query));
      }
    }

    const primaryQuery = parsedQueries[0]?.query;

    if (links.length === 0 && primaryQuery) {
      links.push(buildBingLink("Bing", primaryQuery), buildBilibiliLink(primaryQuery));
    }

    return dedupeLinks(links).slice(0, maxLinks);
  }

  function buildExactStudyLinks(text) {
    const query = String(text || "").trim();

    if (!query) {
      return [];
    }

    return dedupeLinks([
      buildBingLink("Bing", query),
      buildSourceLink(query, `"${query}"`),
    ]);
  }

  function parseSearchQuery(rawQuery) {
    let query = String(rawQuery || "").trim();
    const directLink = parseDirectSearchLink(query);

    if (directLink) {
      return directLink;
    }

    query = unwrapLiteralTarget(query);

    const unwrappedDirectLink = parseDirectSearchLink(query);

    if (unwrappedDirectLink) {
      return unwrappedDirectLink;
    }

    const match = query.match(/^([^:：]{1,20})[:：]\s*(.+)$/);

    if (!match || !resolveTarget(match[1].trim().toLowerCase())) {
      const leadingTarget = parseLeadingTarget(query);

      if (leadingTarget) {
        return leadingTarget;
      }

      return { target: "", query: normalizeSingleSearchTerm(query) };
    }

    return {
      target: match[1].trim().toLowerCase(),
      query: normalizeSingleSearchTerm(match[2].trim()),
    };
  }

  function unwrapLiteralTarget(query) {
    const match = query.match(/^目标\s*[:：]\s*(.+)$/i);

    if (!match) {
      return query;
    }

    const value = match[1].trim();
    const nestedTarget = value.match(/^([^:：]{1,20})[:：]\s*(.+)$/);

    if (nestedTarget && resolveTarget(nestedTarget[1].trim().toLowerCase())) {
      return `${nestedTarget[1].trim()}：${nestedTarget[2].trim()}`;
    }

    const leadingTarget = parseLeadingTarget(value);

    if (leadingTarget) {
      return `${leadingTarget.target}：${leadingTarget.query}`;
    }

    return value;
  }

  function parseLeadingTarget(query) {
    const lowered = query.toLowerCase();

    for (const targetName of TARGET_NAMES) {
      if (!lowered.startsWith(targetName.toLowerCase())) {
        continue;
      }

      const tail = query.slice(targetName.length);

      if (!/^[:：\s]+/.test(tail)) {
        continue;
      }

      const queryText = normalizeSingleSearchTerm(tail.replace(/^[:：\s]+/, "").trim());

      if (queryText) {
        return { target: targetName, query: queryText };
      }
    }

    return null;
  }

  function parseDirectSearchLink(query) {
    const match = query.match(/https?:\/\/[^\s<>"']+/i);

    if (!match) {
      return null;
    }

    const url = cleanDirectUrl(match[0]);

    if (!isSafeHttpUrl(url)) {
      return null;
    }

    const label = query.slice(0, match.index).replace(/[|:：\-\s]+$/, "").trim();
    const displayLabel = isPlaceholderDirectLabel(label) ? getDirectUrlLabel(url) : label;

    return {
      target: "",
      query: displayLabel || url,
      label: displayLabel || getUrlHost(url),
      url,
    };
  }

  function normalizeSingleSearchTerm(query) {
    let term = String(query || "").trim();

    if (!term) {
      return "";
    }

    term = term
      .split(/[，,；;、|]+/)[0]
      .replace(/\s+(?:和|与|及|以及)\s+.*$/, "")
      .replace(/\s+(?:对比|比较|区别|差异|联系|关系)\b.*$/, "")
      .trim();

    const parts = term.split(/\s+/).filter(Boolean);

    if (parts.length <= 1) {
      return term;
    }

    if (/[\u4e00-\u9fff]/.test(parts[0])) {
      return parts[0];
    }

    const asciiParts = [];

    for (const part of parts) {
      if (/[\u4e00-\u9fff]/.test(part)) {
        break;
      }

      asciiParts.push(part);
    }

    return asciiParts.slice(0, 2).join(" ") || parts[0];
  }

  function resolveTarget(rawTarget) {
    return TARGETS[String(rawTarget || "").toLowerCase()] || null;
  }

  function buildTargetLink(target, term) {
    if (!target) {
      return buildBingLink("Bing", term);
    }

    if (target.direct === "bilibili") {
      return buildBilibiliLink(term);
    }

    if (target.direct === "baike") {
      return buildBaiduBaikeLink(term);
    }

    if (target.direct === "source") {
      return buildSourceLink(term);
    }

    if (target.site) {
      return buildBingSiteLink(target.label, target.site, term, target.className);
    }

    return buildBingIntentLink(target.label, term, target.queryPrefix || "", target.className);
  }

  function buildBingLink(label, query, className = "sbc-link-domestic") {
    return buildStudyLink(label, query, `https://www.bing.com/search?q=${encodeURIComponent(query)}`, className);
  }

  function buildBingSiteLink(label, domain, query, className = "sbc-link-limited") {
    const searchQuery = `site:${domain} ${query}`;

    return buildStudyLink(
      label,
      searchQuery,
      `https://www.bing.com/search?q=${encodeURIComponent(searchQuery)}`,
      className,
      query,
    );
  }

  function buildBingIntentLink(label, query, intent, className) {
    const searchQuery = `${query} ${intent}`.trim();

    return buildStudyLink(
      label,
      searchQuery,
      `https://www.bing.com/search?q=${encodeURIComponent(searchQuery)}`,
      className,
      query,
    );
  }

  function buildBilibiliLink(query) {
    return buildStudyLink(
      "B站",
      query,
      `https://search.bilibili.com/all?keyword=${encodeURIComponent(query)}`,
      "sbc-link-domestic",
    );
  }

  function buildBaiduBaikeLink(query) {
    return buildStudyLink(
      "百科",
      query,
      `https://baike.baidu.com/search/word?word=${encodeURIComponent(query)}`,
      "sbc-link-domestic",
    );
  }

  function buildSourceLink(query, labelQuery = query) {
    return buildStudyLink(
      "查出处",
      labelQuery,
      `https://www.bing.com/search?q=${encodeURIComponent(`"${query}"`)}`,
      "sbc-link-domestic",
    );
  }

  function buildStudyLink(site, query, url, className, labelQuery = query) {
    const displayQuery = String(labelQuery || "").trim();

    return {
      site,
      query: displayQuery,
      label: formatStudyLinkLabel(site, displayQuery),
      className,
      url,
    };
  }

  function buildDirectStudyLink(label, url) {
    const displayLabel = String(
      isPlaceholderDirectLabel(label) ? getDirectUrlLabel(url) : label || getDirectUrlLabel(url) || "打开资料",
    ).trim();

    return {
      site: displayLabel,
      query: "",
      label: displayLabel,
      className: getDirectLinkClassName(url),
      url,
    };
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

    if (/baike\.baidu\.com$/.test(host)) {
      return "百度百科";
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
    const normalizedQuery = String(query || "").trim();

    if (!normalizedQuery) {
      return site;
    }

    const displayQuery =
      normalizedQuery.length > 38 ? `${normalizedQuery.slice(0, 38)}...` : normalizedQuery;

    return `${site}：${displayQuery}`;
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
