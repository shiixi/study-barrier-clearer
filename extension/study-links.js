(function initStudyLinks(global) {
  const TARGETS = {
    "b站": { label: "B站", className: "sbc-link-domestic", direct: "bilibili" },
    bilibili: { label: "B站", className: "sbc-link-domestic", direct: "bilibili" },
    github: { label: "GitHub", className: "sbc-link-limited", site: "github.com" },
    "官方文档": { label: "官方文档", className: "sbc-link-limited", queryPrefix: "官方文档" },
    mdn: { label: "MDN", className: "sbc-link-limited", site: "developer.mozilla.org" },
    stackoverflow: { label: "Stack Overflow", className: "sbc-link-limited", site: "stackoverflow.com" },
    "stack overflow": { label: "Stack Overflow", className: "sbc-link-limited", site: "stackoverflow.com" },
    "词典": { label: "词典", className: "sbc-link-limited", site: "wiktionary.org" },
    wiktionary: { label: "词典", className: "sbc-link-limited", site: "wiktionary.org" },
    "维基": { label: "维基百科", className: "sbc-link-limited", site: "wikipedia.org" },
    "维基百科": { label: "维基百科", className: "sbc-link-limited", site: "wikipedia.org" },
    wikipedia: { label: "维基百科", className: "sbc-link-limited", site: "wikipedia.org" },
    "论文": { label: "论文", className: "sbc-link-limited", queryPrefix: "论文" },
    "例题": { label: "例题", className: "sbc-link-domestic", queryPrefix: "例题" },
    "查出处": { label: "查出处", className: "sbc-link-domestic", direct: "source" },
  };

  function buildStudyLinksForQueries(searchQueries, options = {}) {
    const parsedQueries = dedupeQueries(searchQueries).map(parseSearchQuery);
    const links = [];
    const maxLinks = options.maxLinks ?? 3;

    for (const parsed of parsedQueries) {
      if (links.length >= maxLinks) {
        break;
      }

      links.push(buildTargetLink(resolveTarget(parsed.target), parsed.query));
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
      buildGoogleLink(query),
      buildSourceLink(query, `"${query}"`),
      buildBingSiteLink("维基百科", "wikipedia.org", query),
      buildBilibiliLink(query),
    ]);
  }

  function parseSearchQuery(rawQuery) {
    const query = String(rawQuery || "").trim();
    const match = query.match(/^([^:：]{1,20})[:：]\s*(.+)$/);

    if (!match || !resolveTarget(match[1].trim().toLowerCase())) {
      return { target: "", query };
    }

    return {
      target: match[1].trim().toLowerCase(),
      query: match[2].trim(),
    };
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

  function buildGoogleLink(query) {
    return buildStudyLink(
      "Google",
      query,
      `https://www.google.com/search?q=${encodeURIComponent(query)}`,
      "sbc-link-limited",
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
