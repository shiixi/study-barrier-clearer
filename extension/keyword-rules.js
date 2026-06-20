(function initSBCKeywordRules(root) {
  "use strict";

  // Shared keyword extraction rules. Keep this file data-driven so later corpus tuning
  // and AI-assisted review can update rules without touching panel rendering code.
  const DEFAULT_KEYWORD_PARAMS = {
    selection: {
      studyTermLimit: 8,
      maxStudyCandidateScore: 6,
      highQualityPoolMultiplier: 3,
    },
    candidate: {
      maxLooseChineseLength: 5,
      minChineseRunLength: 2,
      minChineseConceptLength: 3,
      maxChineseConceptLength: 6,
      minLongEnglishWordLength: 7,
      maxPreferredEnglishWordLength: 18,
      boundaryFragmentLength: 3,
    },
    score: {
      coreChineseNoun: 0,
      programmingTerm: 1,
      chineseTypeNoun: 2,
      knownStudyTerm: 3,
      shortChineseTerm: 4,
      defaultChineseTerm: 6,
      twoWordEnglishPhrase: 5,
      preferredSingleEnglishWord: 5,
      singleEnglishWord: 6,
      multiWordEnglishPhrase: 7,
      fallback: 8,
    },
    scoreAdjustments: {
      knownChineseSource: -3,
      looseChineseSource: 1,
      longTechnicalPhrase: 1,
      boundaryFragment: 4,
    },
    specificity: {
      programmingTerm: 5,
      knownStudyTerm: 5,
      maxChineseTerm: 5,
      englishLengthDivisor: 4,
      maxEnglishTerm: 5,
    },
  };
  const KEYWORD_PARAMS = mergeKeywordParams(DEFAULT_KEYWORD_PARAMS, root.SBCKeywordParams);

const STOP_WORDS = new Set([
  "a",
  "about",
  "after",
  "also",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "because",
  "before",
  "being",
  "between",
  "by",
  "can",
  "could",
  "every",
  "example",
  "examples",
  "for",
  "from",
  "function",
  "has",
  "have",
  "how",
  "main",
  "method",
  "methods",
  "in",
  "into",
  "is",
  "it",
  "not",
  "of",
  "on",
  "or",
  "other",
  "paragraph",
  "prevent",
  "prevents",
  "result",
  "results",
  "search",
  "should",
  "simple",
  "than",
  "that",
  "the",
  "their",
  "there",
  "these",
  "they",
  "this",
  "text",
  "term",
  "terms",
  "to",
  "through",
  "type",
  "types",
  "use",
  "uses",
  "using",
  "viewed",
  "want",
  "what",
  "when",
  "where",
  "which",
  "while",
  "why",
  "will",
  "with",
  "would",
]);

const CHINESE_TERM_ENDINGS = new Set([
  "\u5b57",
  "\u8bcd",
  "\u540d",
  "\u8bed",
  "\u53e5",
  "\u6587",
  "\u6e90",
  "\u5904",
  "\u4e49",
  "\u4f8b",
  "\u5f0f",
  "\u6570",
  "\u91cf",
  "\u503c",
  "\u5f8b",
  "\u7387",
  "\u6027",
  "\u6cd5",
  "\u7406",
  "\u8bba",
  "\u5b66",
  "\u578b",
  "\u5f62",
  "\u8868",
  "\u56fe",
  "\u5668",
  "\u4ef6",
  "\u7edf",
  "\u6784",
  "\u7a0b",
  "\u7aef",
  "\u7a97",
  "\u94fe",
  "\u6811",
  "\u6808",
  "\u5806",
  "\u7801",
  "\u7d22",
]);

const CHINESE_SPECIALIZED_ENDINGS = new Set([
  "\u9635",
  "\u5411",
  "\u7fa4",
  "\u57df",
  "\u73af",
  "\u6838",
  "\u6808",
  "\u5806",
  "\u6811",
  "\u56fe",
  "\u8868",
  "\u94fe",
  "\u6808",
  "\u7801",
  "\u7a0b",
  "\u5668",
  "\u673a",
  "\u7edf",
  "\u7ed3",
  "\u6784",
  "\u6001",
  "\u6027",
  "\u7387",
  "\u503c",
  "\u91cf",
  "\u6570",
  "\u5143",
  "\u5b50",
  "\u7c7b",
  "\u578b",
  "\u5f0f",
  "\u6cd5",
  "\u8bba",
  "\u5b66",
  "\u8c31",
  "\u7a7a",
  "\u95f4",
  "\u7ef4",
  "\u5ea6",
  "\u8def",
  "\u7531",
  "\u7ebf",
  "\u7a0b",
  "\u7f16",
  "\u8bd1",
  "\u62bd",
  "\u8c61",
  "\u91cf",
  "\u5b50",
  "\u7ea0",
  "\u7f20",
  "\u5085",
  "\u91cc",
  "\u53f6",
  "\u53d8",
  "\u6362",
  "\u7269",
  "\u7406",
  "\u6d4b",
  "\u7f29",
  "\u79ef",
  "\u5377",
  "\u6c60",
  "\u6ce2",
  "\u7c92",
  "\u4f18",
  "\u5316",
  "\u56de",
  "\u5f52",
  "\u6b63",
  "\u5219",
  "\u8fc7",
  "\u62df",
]);

const CHINESE_SPECIALIZED_MARKERS = new Set([
  "\u77e9",
  "\u5411",
  "\u5f20",
  "\u6808",
  "\u5806",
  "\u6811",
  "\u56fe",
  "\u94fe",
  "\u6807",
  "\u6307",
  "\u5f15",
  "\u9012",
  "\u5f52",
  "\u95ed",
  "\u5305",
  "\u7ebf",
  "\u7a0b",
  "\u8fdb",
  "\u534f",
  "\u9501",
  "\u6b7b",
  "\u5f02",
  "\u6b65",
  "\u539f",
  "\u578b",
  "\u54cd",
  "\u5e94",
  "\u7f16",
  "\u8bd1",
  "\u79bb",
  "\u6563",
  "\u6982",
  "\u7387",
  "\u79ef",
  "\u5fae",
  "\u5bfc",
  "\u6781",
  "\u9650",
  "\u7279",
  "\u5f81",
  "\u7ef4",
  "\u5ea6",
  "\u7fa4",
  "\u57df",
  "\u73af",
  "\u6838",
  "\u8c31",
  "\u71b5",
  "\u68af",
  "\u5ea6",
]);

const CHINESE_BAD_EDGE_CHARS = new Set([
  "\u7684",
  "\u4e86",
  "\u548c",
  "\u4e0e",
  "\u6216",
  "\u5728",
  "\u540e",
  "\u524d",
  "\u4e3a",
  "\u4e48",
  "\u4ec0",
  "\u662f",
  "\u4e0d",
  "\u5f88",
  "\u4e5f",
  "\u5c31",
  "\u90fd",
  "\u8fd8",
  "\u8fd9",
  "\u90a3",
  "\u53ca",
  "\u4ee5",
  "\u7528",
  "\u5b83",
  "\u4ed6",
  "\u5979",
  "\u6211",
  "\u4f60",
  "\u4eec",
  "\u4e2d",
  "\u5c06",
  "\u628a",
  "\u88ab",
  "\u79cd",
  "\u8f6c",
  "\u5199",
  "\u5e38",
  "\u7b2c",
  "\u4e3b",
  "\u8981",
  "\u4ecb",
  "\u7ecd",
  "\u6bb5",
  "\u63d0",
  "\u5230",
  "\u51fa",
  "\u73b0",
  "\u522b",
  "\u5207",
  "\u505a",
  "\u6210",
  "\u600e",
  "\u5417",
  "\u5462",
  "\u554a",
]);

const CHINESE_WEAK_TERMS = new Set([
  "\u4e00\u4e2a",
  "\u4e00\u79cd",
  "\u4e0a\u9762",
  "\u4e0b\u9762",
  "\u4e0d\u662f",
  "\u4e13\u4e1a",
  "\u4e3a\u4ec0\u4e48",
  "\u4e4b\u524d",
  "\u4e4b\u540e",
  "\u4e5f\u662f",
  "\u4ec0\u4e48",
  "\u4ed6\u4eec",
  "\u4ee5\u53ca",
  "\u4f46\u662f",
  "\u4f60\u4eec",
  "\u4f7f\u7528",
  "\u5176\u4e2d",
  "\u5173\u4e8e",
  "\u53ef\u4ee5",
  "\u516c\u5f0f",
  "\u5b9a\u7406",
  "\u6982\u5ff5",
  "\u539f\u7406",
  "\u7b97\u6cd5",
  "\u51fd\u6570",
  "\u53d8\u91cf",
  "\u5bf9\u8c61",
  "\u533a\u522b",
  "\u8054\u7cfb",
  "\u8bc1\u660e",
  "\u5b9a\u4e49",
  "\u80cc\u666f",
  "\u7528\u6cd5",
  "\u4f8b\u5b50",
  "\u540d\u8bcd",
  "\u672f\u8bed",
  "\u5355\u8bcd",
  "\u56e0\u4e3a",
  "\u5982\u4f55",
  "\u5982\u679c",
  "\u5b83\u4eec",
  "\u5185\u5bb9",
  "\u5bf9\u4e8e",
  "\u5c31\u662f",
  "\u5f53\u524d",
  "\u600e\u4e48",
  "\u6211\u4eec",
  "\u6216\u8005",
  "\u6240\u4ee5",
  "\u662f\u5426",
  "\u65f6\u5019",
  "\u73b0\u5728",
  "\u7531\u4e8e",
  "\u76ee\u524d",
  "\u6bb5\u843d",
  "\u770b\u5230",
  "\u9009\u4e2d",
  "\u5212\u53d6",
  "\u63d0\u53d6",
  "\u81ea\u52a8\u63d0\u53d6",
  "\u641c\u7d22",
  "\u8bfe\u7a0b",
  "\u8bfe\u7a0b\u91cc",
  "\u8f93\u51fa",
  "\u6253\u5370",
  "\u6570\u5b57",
  "\u65f6\u5019",
  "\u5206\u522b",
  "\u600e\u4e48\u6539",
  "\u54ea\u91cc",
  "\u51fa\u9519",
  "\u62a5\u9519",
  "\u7136\u540e",
  "\u8fd9\u4e2a",
  "\u8fd9\u4e9b",
  "\u8fdb\u884c",
  "\u901a\u8fc7",
  "\u4ecb\u7ecd",
  "\u63d0\u5230",
  "\u51fa\u73b0",
  "\u522b\u5207",
  "\u524d\u534a\u6bb5",
  "\u540e\u534a\u6bb5",
  "\u4e2d\u95f4",
  "\u90a3\u4e2a",
  "\u90a3\u4e9b",
  "\u57fa\u7840",
  "\u7406\u89e3",
  "\u95ee\u9898",
  "\u7ecf\u5e38",
  "\u4e00\u8d77",
  "\u968f\u673a\u53d8\u91cf",
  "\u5e94\u7528\u9898",
  "\u5e94\u7528\u9898\u91cc",
  "\u8fc7\u7a0b\u53c2\u6570",
  "\u600e\u4e48\u6c42",
  "\u4ec0\u4e48\u65f6\u5019",
  "\u600e\u4e48\u8ba1\u7b97",
  "\u600e\u4e48\u5f52\u4e00\u5316",
  "\u6c42\u6982\u7387",
  "\u81f3\u5c11\u53d1\u751f",
  "\u5148\u5bf9",
  "\u518d\u6c42",
  "\u533a\u57df\u6982\u7387",
  "\u8def\u7a0b",
  "\u53d8\u957f",
  "\u533a\u5206",
  "\u89c9\u5f97\u8def\u7a0b",
  "\u8def\u7a0b\u4f1a\u53d8",
  "\u7a0b\u5e94\u8be5\u53d8",
  "\u5458\u89c9\u5f97\u8def\u7a0b",
  "\u5f97\u8def\u7a0b\u4f1a\u53d8",
  "\u540c\u4e00\u4e2a\u4e1c\u897f",
  "\u6d4b\u91cf\u4e24\u7aef",
  "\u516c\u5f0f\u4e3a",
  "\u5730\u7403\u4eba",
  "\u6d4b\u91cf\u5730\u7403",
  "\u6d4b\u91cf\u661f\u7403",
  "\u5927\u4e8e",
  "\u770b\u8d77\u6765",
  "\u66f4\u8fdc",
  "\u5de6\u8fb9",
  "\u7c7b\u578b\u4e0d\u80fd",
  "\u53ea\u80fd\u9a71\u52a8",
  "\u5fc5\u987b\u5199",
  "\u5de6\u4fa7",
  "\u5e94\u8be5\u4f7f\u7528",
  "\u53ef\u4ee5\u7528",
  "\u53ef\u4ee5\u653e\u8fdb",
  "\u9700\u8981\u907f\u514d",
  "\u7528\u4e8e\u6279\u91cf",
  "\u91cd\u590d\u751f\u6210",
  "\u4e0d\u540c\u786c\u4ef6",
  "\u591a\u9009\u4e00\u751f\u6210",
  "\u6bcf\u6b21\u5faa\u73af",
  "\u8fd9\u6837\u7684",
]);

const CHINESE_CORE_NOUNS = new Set([
  "\u5f20\u91cf",
  "\u77e9\u9635",
  "\u5411\u91cf",
  "\u6307\u9488",
  "\u5f15\u7528",
  "\u8fdb\u7a0b",
  "\u7ebf\u7a0b",
  "\u534f\u7a0b",
  "\u95ed\u5305",
]);

const CHINESE_TYPE_NOUNS = new Set([
  "\u6d6e\u70b9\u6570",
  "\u6574\u6570",
  "\u5c0f\u6570",
  "\u5e03\u5c14\u503c",
  "\u5b57\u7b26\u4e32",
  "\u6570\u7ec4",
  "\u5217\u8868",
  "\u5143\u7ec4",
  "\u5b57\u5178",
  "\u96c6\u5408",
  "\u6570\u636e\u7c7b\u578b",
  "\u5f20\u91cf\u7c7b\u578b",
]);

const CHINESE_SPLIT_WORDS = [
  "\u524d\u534a\u6bb5",
  "\u540e\u534a\u6bb5",
  "\u4e2d\u95f4",
  "\u4ecb\u7ecd",
  "\u63d0\u5230",
  "\u51fa\u73b0",
  "\u522b\u5207\u51fa",
  "\u522b\u5207",
  "\u8f6c\u4e3a",
  "\u975e\u5e38",
  "\u6700\u5e38\u7528",
  "\u7b2c\u4e00\u79cd",
  "\u4e3b\u8981",
  "\u5176\u4e2d",
  "\u4ee5\u53ca",
  "\u5e76\u4e14",
  "\u56e0\u4e3a",
  "\u6240\u4ee5",
  "\u5982\u679c",
  "\u4f46\u662f",
  "\u7136\u540e",
  "\u901a\u8fc7",
  "\u5bf9\u4e8e",
  "\u5173\u4e8e",
  "\u4f5c\u4e3a",
  "\u4e00\u79cd",
  "\u8fd9\u79cd",
  "\u90a3\u79cd",
  "\u7c7b\u578b",
  "\u5199\u6cd5",
  "\u8bfe\u7a0b\u91cc",
  "\u8bfe\u7a0b",
  "\u7406\u89e3\u6210",
  "\u603b\u8f93\u51fa",
  "\u53ea\u8f93\u51fa",
  "\u600e\u4e48",
  "\u54ea\u91cc",
  "\u5206\u522b",
  "\u65f6\u5019",
  "\u7b80\u5355",
  "\u5e38\u7528",
  "\u4e3a\u4ec0\u4e48",
  "\u600e\u4e48",
  "\u600e\u4e48\u6c42",
  "\u600e\u4e48\u8ba1\u7b97",
  "\u600e\u4e48\u5f52\u4e00\u5316",
  "\u4ec0\u4e48\u65f6\u5019",
  "\u6c42\u6982\u7387",
  "\u5e94\u7528\u9898\u91cc",
  "\u5e94\u7528\u9898",
  "\u81f3\u5c11\u53d1\u751f",
  "\u5148\u5bf9",
  "\u518d\u6c42",
  "\u89c9\u5f97",
  "\u8def\u7a0b",
  "\u4f1a\u53d8",
  "\u53d8\u957f",
  "\u533a\u5206",
  "\u540c\u4e00\u4e2a",
  "\u516c\u5f0f\u4e3a",
  "\u770b\u8d77\u6765",
  "\u5de6\u8fb9",
  "\u5de6\u4fa7",
  "\u53ea\u80fd",
  "\u9a71\u52a8",
  "\u5fc5\u987b",
  "\u5e94\u8be5",
  "\u53ef\u4ee5",
  "\u7528\u4e8e",
  "\u91cd\u590d\u751f\u6210",
  "\u6bcf\u6b21\u5faa\u73af",
  "\u8fd9\u6837\u7684",
  "\u5982\u4f55",
  "\u4ec0\u4e48",
  "\u5728",
  "\u4e2d",
  "\u5c06",
  "\u628a",
  "\u88ab",
  "\u4e3a",
  "\u548c",
  "\u4e0e",
  "\u6216",
  "\u7684",
  "\u4e86",
  "\u662f",
  "\u6709",
  "\u79cd",
  "\u7b2c",
  "\u6700",
];

const CHINESE_STUDY_TERMS = [
  "\u7ed3\u5408\u5f8b",
  "\u91cf\u5b50\u7ea0\u7f20",
  "\u5085\u91cc\u53f6\u53d8\u6362",
  "\u7269\u7406\u6d4b\u91cf",
  "\u5377\u79ef",
  "\u6c60\u5316",
  "\u56de\u5f52",
  "\u6b63\u5219\u5316",
  "\u8fc7\u62df\u5408",
  "\u68af\u5ea6\u4e0b\u964d",
  "\u5f20\u91cf",
  "\u6d6e\u70b9\u6570",
  "\u6574\u6570",
  "\u5c0f\u6570",
  "\u5e03\u5c14\u503c",
  "\u5b57\u7b26\u4e32",
  "\u6570\u7ec4",
  "\u5217\u8868",
  "\u5143\u7ec4",
  "\u5b57\u5178",
  "\u96c6\u5408",
  "\u6570\u636e\u7c7b\u578b",
  "\u5f20\u91cf\u7c7b\u578b",
  "\u540e\u7aef",
  "\u524d\u7aef",
  "\u6d4f\u89c8\u5668",
  "\u77e9\u9635\u4e58\u6cd5",
  "\u7ebf\u6027\u53d8\u6362",
  "\u590d\u5408\u51fd\u6570",
  "\u6982\u7387\u5206\u5e03",
  "\u65f6\u95f4\u590d\u6742\u5ea6",
  "\u7a7a\u95f4\u590d\u6742\u5ea6",
  "\u6570\u636e\u7ed3\u6784",
  "\u64cd\u4f5c\u7cfb\u7edf",
  "\u8ba1\u7b97\u673a\u7f51\u7edc",
  "\u7f16\u8bd1\u539f\u7406",
  "\u79bb\u6563\u6570\u5b66",
  "\u6570\u7406\u903b\u8f91",
  "\u8c13\u8bcd\u903b\u8f91",
  "\u4e00\u9636\u8c13\u8bcd\u903b\u8f91",
  "\u8c13\u8bcd\u6f14\u7b97",
  "\u5f62\u5f0f\u6f14\u7b97",
  "\u81ea\u7136\u63a8\u7406",
  "\u63a8\u7406\u7cfb\u7edf",
  "\u516c\u7406\u5316\u7cfb\u7edf",
  "\u63a8\u7406\u89c4\u5219",
  "\u5206\u79bb\u89c4\u5219",
  "\u8574\u542b\u5f15\u5165\u89c4\u5219",
  "\u903b\u8f91\u8054\u7ed3\u8bcd",
  "\u5168\u79f0\u91cf\u8bcd",
  "\u5b58\u5728\u91cf\u8bcd",
  "\u8574\u542b\u8fde\u63a5\u8bcd",
  "\u8de8\u91cf\u8bcd\u5206\u914d",
  "\u5355\u5411\u6709\u6548\u6027",
  "\u5b9e\u8d28\u8574\u542b",
  "\u5047\u524d\u4ef6",
  "\u8574\u542b\u5f0f",
  "\u8bba\u57df",
  "\u89e3\u91ca",
  "\u6a21\u578b",
  "\u53cd\u4f8b",
  "\u4e8c\u5143\u5173\u7cfb",
  "\u76f8\u7b49\u5173\u7cfb",
  "\u5bf9\u79f0\u6027",
  "\u53cd\u5bf9\u79f0\u6027",
  "\u7b49\u4ef7\u5173\u7cfb",
  "\u96c6\u5408\u5212\u5206",
  "\u5212\u5206",
  "\u5212\u5206\u5757",
  "\u52a0\u7ec6",
  "\u540c\u6784\u5bf9\u5e94",
  "FC",
  "ND",
  "Formal Calculus",
  "Natural Deduction",
  "Modus Ponens",
  "Predicate Logic",
  "\u7ebf\u6027\u4ee3\u6570",
  "\u5fae\u79ef\u5206",
  "\u76f8\u5bf9\u8bba",
  "\u72ed\u4e49\u76f8\u5bf9\u8bba",
  "\u5c3a\u7f29\u6548\u5e94",
  "\u957f\u5ea6\u6536\u7f29",
  "\u65f6\u95f4\u81a8\u80c0",
  "\u98de\u8239\u53c2\u8003\u7cfb",
  "\u5730\u7403\u53c2\u8003\u7cfb",
  "\u53c2\u8003\u7cfb",
  "\u56fa\u6709\u957f\u5ea6",
  "\u539f\u957f",
  "\u8fd0\u52a8\u957f\u5ea6",
  "\u5c3a\u7f29\u516c\u5f0f",
  "\u6d1b\u4f26\u5179\u53d8\u6362",
  "\u7269\u7406\u4e8b\u4ef6",
  "\u540c\u65f6\u6d4b\u91cf",
  "\u6d4b\u91cf\u957f\u5ea6",
  "\u540c\u65f6\u6027\u76f8\u5bf9\u6027",
  "\u540c\u65f6\u6027",
  "\u4e0d\u540c\u65f6\u6d4b\u91cf",
  "\u65f6\u7a7a\u5750\u6807\u5dee",
  "\u7269\u7406\u957f\u5ea6",
  "\u5b87\u5b99\u81a8\u80c0",
  "\u661f\u7cfb\u9000\u884c",
  "\u5149\u884c\u5dee\u6548\u5e94",
  "Terrell\u6548\u5e94",
  "\u89c6\u89c9\u6210\u50cf",
  "\u6cca\u677e\u5206\u5e03",
  "\u6cca\u677e\u8fc7\u7a0b",
  "\u968f\u673a\u4e8b\u4ef6",
  "\u6837\u672c\u5747\u503c",
  "\u9a6c\u5c14\u79d1\u592b\u4e0d\u7b49\u5f0f",
  "\u5207\u6bd4\u96ea\u592b\u4e0d\u7b49\u5f0f",
  "\u4e00\u5143\u968f\u673a\u53d8\u91cf",
  "\u4e8c\u5143\u968f\u673a\u53d8\u91cf",
  "\u968f\u673a\u53d8\u91cf",
  "\u8054\u5408PMF",
  "\u8fb9\u7f18PMF",
  "\u8054\u5408CDF",
  "\u8fb9\u7f18CDF",
  "\u6761\u4ef6CDF",
  "\u8054\u5408PDF",
  "\u8fb9\u7f18PDF",
  "\u6761\u4ef6PDF",
  "\u77e9\u5f62\u533a\u57df\u6982\u7387",
  "\u534f\u65b9\u5dee",
  "\u76f8\u5173\u7cfb\u6570",
  "\u5f52\u4e00\u5316",
  "\u504f\u5bfc",
  "\u6781\u9650",
  "\u5bfc\u6570",
  "\u79ef\u5206",
  "\u5411\u91cf",
  "\u77e9\u9635",
  "\u7279\u5f81\u503c",
  "\u7279\u5f81\u5411\u91cf",
  "\u7ebf\u6027\u65e0\u5173",
  "\u77e9\u9635\u79e9",
  "\u5411\u91cf\u7a7a\u95f4",
  "\u9012\u5f52",
  "\u6307\u9488",
  "\u5f15\u7528",
  "\u8fdb\u7a0b",
  "\u7ebf\u7a0b",
  "\u6b7b\u9501",
  "\u534f\u7a0b",
  "\u5f02\u6b65",
  "\u56de\u8c03",
  "\u95ed\u5305",
  "\u539f\u578b\u94fe",
  "\u54cd\u5e94\u6a21\u578b",
  "\u865a\u62df\u5185\u5b58",
  "\u8c03\u5ea6\u7b97\u6cd5",
  "\u5e76\u53d1\u6a21\u578b",
  "Python",
  "python",
  "def",
  "print",
  "self",
  "__init__",
  "super().__init__",
  "\u53c2\u6570\u5217\u8868",
  "\u8fd4\u56de\u503c",
  "\u6587\u6863\u5b57\u7b26\u4e32",
  "\u9ed8\u8ba4\u53c2\u6570",
  "\u5173\u952e\u5b57\u53c2\u6570",
  "\u53ef\u53d8\u53c2\u6570",
  "\u533f\u540d\u51fd\u6570",
  "\u7c7b\u578b\u63d0\u793a",
  "\u7279\u6b8a\u65b9\u6cd5",
  "\u9b54\u6cd5\u65b9\u6cd5",
  "\u521d\u59cb\u5316\u65b9\u6cd5",
  "\u5b9e\u4f8b\u5c5e\u6027",
  "\u6784\u9020\u51fd\u6570",
  "\u5b9e\u4f8b\u5316",
  "\u6362\u884c\u7b26",
  "\u8f6c\u4e49\u5b57\u7b26",
  "sep\u53c2\u6570",
  "Verilog",
  "SystemVerilog",
  "reg",
  "assign",
  "wire",
  "tri",
  "net",
  "net\u7c7b\u578b",
  "logic",
  "always",
  "always @(*)",
  "always\u5757",
  "genvar",
  "generate",
  "generate-for",
  "generate-if",
  "generate-case",
  "parameter",
  "MODE",
  "xor_loop",
  "\u8fde\u7eed\u8d4b\u503c",
  "\u8fc7\u7a0b\u5757",
  "\u591a\u9a71\u52a8",
  "\u786c\u4ef6\u7ed3\u6784",
  "\u6a21\u5757\u4f8b\u5316",
  "\u6761\u4ef6\u751f\u6210",
  "generate\u5faa\u73af",
  "\u547d\u540d\u751f\u6210\u5757",
  "\u5b9e\u4f8b\u540d",
  "PyTorch",
  "Tensor",
  "tensor.item",
  "tolist",
  "torch.numel",
  "\u6574\u6570\u7d22\u5f15",
  "NumPy",
  "numpy",
  "NumPy\u6570\u7ec4",
  "ndarray",
  "GPU",
  "\u81ea\u52a8\u6c42\u5bfc",
  "\u5171\u4eab\u5185\u5b58",
  "Pandas",
  "data.iloc",
  "fillna",
  "get_dummies",
  "isna",
  "idxmax",
  "drop",
  "\u6570\u636e\u9884\u5904\u7406",
  "\u7f3a\u5931\u503c",
  "\u72ec\u70ed\u7f16\u7801",
  "\u7c7b\u522b\u7279\u5f81",
  "\u8303\u6570",
  "L2\u8303\u6570",
  "\u6b27\u51e0\u91cc\u5f97\u8303\u6570",
  "\u7ef4\u5ea6\u7f29\u51cf",
  "dim",
  "reshape",
  "torch.arange",
  "torch.linalg.norm",
  "torch.norm",
  "linalg.norm",
  "d.float",
  "float32",
  "float64",
  "dtype",
  "\u6574\u6570\u5f20\u91cf",
  "lambda",
  "P(X=k)",
  "mean",
  "var",
  "joint pmf",
  "margin pmf",
  "cov",
  "correlation coefficient",
  "CDF",
  "PDF",
  "F(b)-F(a)",
  "margin cdf",
  "\u6761\u4ef6cdf",
  "gamma",
  "v^2/c^2",
];

function extractStudyTerms(text) {
  const normalizedText = text.replace(/\s+/g, " ");
  const candidates = collectStudyCandidates(normalizedText);
  const seen = new Set();
  const accepted = [];

  for (const candidate of candidates) {
    const term = normalizeTerm(candidate.term);
    const key = term.toLowerCase();

    if (
      !term ||
      seen.has(key) ||
      isWeakTerm(term) ||
      !isIndependentStudyConcept(term)
    ) {
      continue;
    }

    seen.add(key);
    accepted.push({
      ...candidate,
      term,
      score: getCandidateScore(term, candidate),
    });
  }

  return selectBalancedStudyTerms(removeCoveredCandidateSlices(accepted)).map(
    (candidate) => candidate.term,
  );
}

function analyzeStudyTerms(text) {
  const normalizedText = text.replace(/\s+/g, " ");
  const rawCandidates = collectStudyCandidates(normalizedText);
  const seen = new Set();
  const inspectedCandidates = [];
  const acceptedCandidates = [];

  for (const candidate of rawCandidates) {
    const term = normalizeTerm(candidate.term);
    const key = term.toLowerCase();
    const inspectedCandidate = {
      ...candidate,
      rawTerm: candidate.term,
      term,
      score: term ? getCandidateScore(term, candidate) : null,
      status: "filtered",
      reason: "",
    };

    if (!term) {
      inspectedCandidate.reason = "empty-after-normalize";
    } else if (seen.has(key)) {
      inspectedCandidate.reason = "duplicate";
    } else if (isWeakTerm(term)) {
      inspectedCandidate.reason = "weak-term";
    } else if (!isIndependentStudyConcept(term)) {
      inspectedCandidate.reason = "not-independent-concept";
    } else {
      seen.add(key);
      inspectedCandidate.status = "accepted";
      acceptedCandidates.push(inspectedCandidate);
    }

    inspectedCandidates.push(inspectedCandidate);
  }

  const uncoveredCandidates = removeCoveredCandidateSlices(acceptedCandidates);
  const uncoveredSet = new Set(uncoveredCandidates);
  const selectedCandidates = selectBalancedStudyTerms(uncoveredCandidates);
  const selectedSet = new Set(selectedCandidates);

  for (const candidate of acceptedCandidates) {
    if (!uncoveredSet.has(candidate)) {
      candidate.status = "filtered";
      candidate.reason = getCoveredCandidateRejectionReason(
        candidate,
        acceptedCandidates,
      ) || "covered-candidate";
    } else if (selectedSet.has(candidate)) {
      candidate.status = "selected";
      candidate.reason = "selected";
    } else {
      candidate.status = "not-selected";
      candidate.reason = "outside-balanced-selection";
    }
  }

  return {
    text,
    normalizedText,
    rawCandidateCount: rawCandidates.length,
    acceptedCandidateCount: acceptedCandidates.length,
    uncoveredCandidateCount: uncoveredCandidates.length,
    selectedCandidateCount: selectedCandidates.length,
    candidates: inspectedCandidates,
    selectedCandidates,
    terms: selectedCandidates.map((candidate) => candidate.term),
  };
}

function collectStudyCandidates(text) {
  return [
    ...extractChineseTermCandidates(text),
    ...extractCodeTermCandidates(text),
    ...extractShortTextTermCandidates(text),
    ...extractTechnicalPhraseCandidates(text),
    ...extractSingleWordTermCandidates(text),
  ];
}

function extractChineseTermCandidates(text) {
  const knownTerms = [];

  for (const term of CHINESE_STUDY_TERMS) {
    for (const range of findAllTermRanges(text, term, !isChineseTerm(term))) {
      knownTerms.push({
        term,
        start: range.start,
        end: range.end,
        source: "known-chinese",
      });
    }

    if (term.includes(".") && !isChineseTerm(term)) {
      const methodName = term.slice(term.lastIndexOf("."));

      for (const range of findAllTermRanges(text, methodName, true)) {
        knownTerms.push({
          term,
          start: range.start,
          end: range.end,
          source: "known-chinese",
        });
      }
    }
  }

  const looseTerms = [];

  for (const match of text.matchAll(/[\u4e00-\u9fffA-Za-z0-9_+-]{2,}/g)) {
    const rawTerm = match[0];

    if (!/[\u4e00-\u9fff]/.test(rawTerm)) {
      continue;
    }

    for (const candidate of buildChineseCandidates(rawTerm, match.index ?? 0)) {
      looseTerms.push(candidate);
    }
  }

  return [...knownTerms, ...looseTerms];
}

function buildChineseCandidates(term, baseStart) {
  const candidates = [];
  const chineseRuns = splitChineseRuns(term, baseStart);

  for (const chineseRun of chineseRuns) {
    const maxLength = Math.min(
      KEYWORD_PARAMS.candidate.maxLooseChineseLength,
      chineseRun.text.length,
    );

    if (
      chineseRun.text.length <= KEYWORD_PARAMS.candidate.maxLooseChineseLength &&
      isUsefulChineseCandidate(chineseRun.text)
    ) {
      candidates.push({
        term: chineseRun.text,
        start: chineseRun.start,
        end: chineseRun.end,
        source: "loose-chinese",
      });
    }

    for (let size = maxLength; size >= KEYWORD_PARAMS.candidate.minChineseRunLength; size -= 1) {
      for (let start = 0; start <= chineseRun.text.length - size; start += 1) {
        const candidate = chineseRun.text.slice(start, start + size);

        if (isUsefulChineseCandidate(candidate)) {
          candidates.push({
            term: candidate,
            start: chineseRun.start + start,
            end: chineseRun.start + start + size,
            source: "loose-chinese",
          });
        }
      }
    }
  }

  return candidates;
}

function splitChineseRuns(term, baseStart) {
  const runs = [];
  let currentText = "";
  let currentStart = 0;

  const flush = (index) => {
    if (currentText.length >= KEYWORD_PARAMS.candidate.minChineseRunLength) {
      runs.push({
        text: currentText,
        start: baseStart + currentStart,
        end: baseStart + index,
      });
    }

    currentText = "";
  };

  for (let index = 0; index < term.length; index += 1) {
    const char = term[index];

    if (!/[\u4e00-\u9fff]/.test(char)) {
      flush(index);
      continue;
    }

    if (!currentText) {
      currentStart = index;
    }

    currentText += char;
  }

  flush(term.length);

  let splitRuns = runs;

  for (const splitWord of CHINESE_SPLIT_WORDS) {
    splitRuns = splitRuns.flatMap((run) => splitChineseRunByWord(run, splitWord));
  }

  return splitRuns.filter(
    (part) => part.text.length >= KEYWORD_PARAMS.candidate.minChineseRunLength,
  );
}

function splitChineseRunByWord(run, splitWord) {
  const parts = [];
  let searchStart = 0;
  let splitIndex = run.text.indexOf(splitWord, searchStart);

  while (splitIndex >= 0) {
    if (splitIndex > searchStart) {
      parts.push({
        text: run.text.slice(searchStart, splitIndex),
        start: run.start + searchStart,
        end: run.start + splitIndex,
      });
    }

    searchStart = splitIndex + splitWord.length;
    splitIndex = run.text.indexOf(splitWord, searchStart);
  }

  if (searchStart < run.text.length) {
    parts.push({
      text: run.text.slice(searchStart),
      start: run.start + searchStart,
      end: run.end,
    });
  }

  return parts;
}

function isUsefulChineseCandidate(candidate) {
  if (
    CHINESE_WEAK_TERMS.has(candidate) ||
    candidate.length < KEYWORD_PARAMS.candidate.minChineseRunLength ||
    candidate.length > KEYWORD_PARAMS.candidate.maxLooseChineseLength
  ) {
    return false;
  }

  if (isKnownChineseStudyTerm(candidate)) {
    return true;
  }

  const firstChar = candidate[0];
  const lastChar = candidate[candidate.length - 1];

  if (
    CHINESE_BAD_EDGE_CHARS.has(firstChar) ||
    CHINESE_BAD_EDGE_CHARS.has(lastChar)
  ) {
    return false;
  }

  if (CHINESE_SPECIALIZED_ENDINGS.has(lastChar) && hasSpecializedChineseMarker(candidate)) {
    return true;
  }

  if (
    candidate.length === 2 &&
    /[\u91cf\u6570\u503c\u7c7b\u578b\u6cd5]$/.test(candidate) &&
    hasSpecializedChineseMarker(candidate)
  ) {
    return true;
  }

  return false;
}

function isIndependentStudyConcept(term) {
  if (looksLikeProgrammingTerm(term)) {
    return true;
  }

  if (isKnownChineseStudyTerm(term)) {
    return true;
  }

  if (/^[A-Za-z][A-Za-z-]*$/.test(term)) {
    return term.length >= KEYWORD_PARAMS.candidate.minLongEnglishWordLength;
  }

  if (term.includes(" ")) {
    return term
      .split(/\s+/)
      .some(
        (word) =>
          looksLikeProgrammingTerm(word) ||
          word.length >= KEYWORD_PARAMS.candidate.minLongEnglishWordLength,
      );
  }

  if (!/^[\u4e00-\u9fff]+$/.test(term)) {
    return true;
  }

  if (
    CHINESE_CORE_NOUNS.has(term) ||
    CHINESE_TYPE_NOUNS.has(term) ||
    isKnownChineseStudyTerm(term)
  ) {
    return true;
  }

  if (
    term.length < KEYWORD_PARAMS.candidate.minChineseConceptLength ||
    term.length > KEYWORD_PARAMS.candidate.maxChineseConceptLength
  ) {
    return false;
  }

  if (!hasSpecializedChineseMarker(term)) {
    return false;
  }

  if (!CHINESE_SPECIALIZED_ENDINGS.has(term[term.length - 1])) {
    return false;
  }

  return !looksLikeBrokenChineseTerm(term);
}

function hasSpecializedChineseMarker(term) {
  return [...term].some((char) => CHINESE_SPECIALIZED_MARKERS.has(char));
}

function looksLikeBrokenChineseTerm(term) {
  return (
    /^[\u4e8e\u4e0e\u548c\u7684\u4e3a\u5728\u5c06\u628a\u88ab]/.test(term) ||
    /[\u4e8e\u4e0e\u548c\u7684\u4e3a\u5728\u5c06\u628a\u88ab]$/.test(term) ||
    /[\u4e8e\u4e0e\u548c\u7684\u4e3a\u5728\u5c06\u628a\u88ab][\u4e00-\u9fff]{1,2}$/.test(term)
  );
}

function looksLikeBrokenChineseSlice(candidate) {
  return (
    (candidate.term === "var" && candidate.rawTerm === "genvar") ||
    looksLikeBrokenChineseTerm(candidate.term) ||
    (candidate.source === "loose-chinese" &&
      containsKnownChineseStudyTerm(candidate.term))
  );
}

function extractCodeTermCandidates(text) {
  return collectRegexCandidates(
    text,
    /\b(?:[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+|[A-Za-z]+_[A-Za-z0-9_]+|[A-Z]?[a-z]+[A-Z][A-Za-z]*|[A-Z]{2,})\b/g,
    "code",
  );
}

function extractShortTextTermCandidates(text) {
  return collectRegexCandidates(
    text,
    /\b[A-Za-z][A-Za-z-]{2,}\b/g,
    "english-word",
  ).filter((candidate) => !STOP_WORDS.has(candidate.term.toLowerCase()));
}

function extractTechnicalPhraseCandidates(text) {
  const phrasePattern = /\b(?:[A-Z][A-Za-z-]{2,}|[A-Z]{2,})(?:\s+(?:[A-Z][A-Za-z-]{2,}|[A-Z]{2,})){1,3}\b/g;

  return collectRegexCandidates(text, phrasePattern, "technical-phrase")
    .filter((candidate) =>
      candidate.term
        .split(/\s+/)
        .some((word) => !STOP_WORDS.has(word.toLowerCase())),
    );
}

function extractSingleWordTermCandidates(text) {
  return collectRegexCandidates(
    text,
    /\b[A-Za-z][A-Za-z-]{6,}\b/g,
    "long-english-word",
  ).filter((candidate) => !STOP_WORDS.has(candidate.term.toLowerCase()));
}

function collectRegexCandidates(text, regex, source) {
  return [...text.matchAll(regex)].map((match) => ({
    term: match[0],
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
    source,
  }));
}

function findAllTermRanges(text, term, ignoreCase = false) {
  const ranges = [];
  const sourceText = ignoreCase ? text.toLowerCase() : text;
  const targetTerm = ignoreCase ? term.toLowerCase() : term;
  let start = sourceText.indexOf(targetTerm);

  while (start >= 0) {
    ranges.push({
      start,
      end: start + term.length,
    });
    start = sourceText.indexOf(targetTerm, start + term.length);
  }

  return ranges;
}

function normalizeTerm(term) {
  return term
    .replace(/^[^A-Za-z_$.\u4e00-\u9fff]+|[^A-Za-z0-9_$+\-\u4e00-\u9fff)]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isWeakTerm(term) {
  const lowerTerm = term.toLowerCase();
  const words = lowerTerm.split(/\s+/);

  if (words.every((word) => STOP_WORDS.has(word))) {
    return true;
  }

  if (CHINESE_WEAK_TERMS.has(term)) {
    return true;
  }

  if (isKnownChineseStudyTerm(term)) {
    return false;
  }

  if (/^[\u4e00-\u9fff]+$/.test(term) && term.length > 6) {
    return true;
  }

  return term.length < 2;
}

function removeCoveredCandidateSlices(candidates) {
  const strongChineseCandidates = candidates.filter(
    (candidate) =>
      isChineseTerm(candidate.term) &&
      (candidate.source === "known-chinese" ||
        CHINESE_CORE_NOUNS.has(candidate.term) ||
        CHINESE_TYPE_NOUNS.has(candidate.term)),
  );

  return candidates.filter((candidate) => {
    const term = candidate.term;

    if (isChineseTerm(term) && looksLikeBrokenChineseSlice(candidate)) {
      return false;
    }

    if (
      strongChineseCandidates.some(
        (strongCandidate) =>
          strongCandidate.term !== term &&
          strongCandidate.start <= candidate.start &&
          strongCandidate.end >= candidate.end,
      )
    ) {
      return false;
    }

    return !candidates.some(
      (otherCandidate) =>
        otherCandidate !== candidate &&
        otherCandidate.score <= candidate.score &&
        areSameScriptFamily(term, otherCandidate.term) &&
        otherCandidate.term.length > term.length &&
        otherCandidate.start <= candidate.start &&
        otherCandidate.end >= candidate.end,
    );
  });
}

function getCoveredCandidateRejectionReason(candidate, candidates) {
  const strongChineseCandidates = candidates.filter(
    (otherCandidate) =>
      isChineseTerm(otherCandidate.term) &&
      (otherCandidate.source === "known-chinese" ||
        CHINESE_CORE_NOUNS.has(otherCandidate.term) ||
        CHINESE_TYPE_NOUNS.has(otherCandidate.term)),
  );

  if (isChineseTerm(candidate.term) && looksLikeBrokenChineseSlice(candidate)) {
    return "broken-chinese-slice";
  }

  if (
    strongChineseCandidates.some(
      (strongCandidate) =>
        strongCandidate.term !== candidate.term &&
        strongCandidate.start <= candidate.start &&
        strongCandidate.end >= candidate.end,
    )
  ) {
    return "covered-by-stronger-chinese";
  }

  if (
    candidates.some(
      (otherCandidate) =>
        otherCandidate !== candidate &&
        otherCandidate.score <= candidate.score &&
        areSameScriptFamily(candidate.term, otherCandidate.term) &&
        otherCandidate.term.length > candidate.term.length &&
        otherCandidate.start <= candidate.start &&
        otherCandidate.end >= candidate.end,
    )
  ) {
    return "covered-by-longer-better-candidate";
  }

  return "";
}

function isKnownChineseStudyTerm(term) {
  const lowerTerm = term.toLowerCase();
  return CHINESE_STUDY_TERMS.some((knownTerm) =>
    knownTerm.toLowerCase() === lowerTerm
  );
}

function getTermSortScore(term) {
  if (CHINESE_CORE_NOUNS.has(term)) {
    return KEYWORD_PARAMS.score.coreChineseNoun;
  }

  if (looksLikeProgrammingTerm(term)) {
    return KEYWORD_PARAMS.score.programmingTerm;
  }

  if (CHINESE_TYPE_NOUNS.has(term)) {
    return KEYWORD_PARAMS.score.chineseTypeNoun;
  }

  if (isKnownChineseStudyTerm(term)) {
    return KEYWORD_PARAMS.score.knownStudyTerm;
  }

  if (/^[\u4e00-\u9fff]+$/.test(term)) {
    return term.length <= KEYWORD_PARAMS.candidate.maxLooseChineseLength - 1
      ? KEYWORD_PARAMS.score.shortChineseTerm
      : KEYWORD_PARAMS.score.defaultChineseTerm;
  }

  const wordCount = term.split(/\s+/).length;

  if (wordCount === 2) {
    return KEYWORD_PARAMS.score.twoWordEnglishPhrase;
  }

  if (
    wordCount === 1 &&
    term.length >= KEYWORD_PARAMS.candidate.minLongEnglishWordLength &&
    term.length <= KEYWORD_PARAMS.candidate.maxPreferredEnglishWordLength
  ) {
    return KEYWORD_PARAMS.score.preferredSingleEnglishWord;
  }

  if (wordCount === 1) {
    return KEYWORD_PARAMS.score.singleEnglishWord;
  }

  if (wordCount >= 3 && wordCount <= 4) {
    return KEYWORD_PARAMS.score.multiWordEnglishPhrase;
  }

  return KEYWORD_PARAMS.score.fallback;
}

function getCandidateScore(term, candidate) {
  let score = getTermSortScore(term);

  if (candidate.source === "known-chinese") {
    score += KEYWORD_PARAMS.scoreAdjustments.knownChineseSource;
  }

  if (candidate.source === "loose-chinese") {
    score += KEYWORD_PARAMS.scoreAdjustments.looseChineseSource;
  }

  if (candidate.source === "technical-phrase") {
    score += term.split(/\s+/).length >= 3
      ? KEYWORD_PARAMS.scoreAdjustments.longTechnicalPhrase
      : 0;
  }

  if (isChineseTerm(term) && looksLikeBoundaryFragment(term, candidate)) {
    score += KEYWORD_PARAMS.scoreAdjustments.boundaryFragment;
  }

  return score;
}

function selectBalancedStudyTerms(candidates) {
  const termLimit = KEYWORD_PARAMS.selection.studyTermLimit;
  const sortedByQuality = candidates
    .filter((candidate) => candidate.score <= KEYWORD_PARAMS.selection.maxStudyCandidateScore)
    .sort(compareStudyCandidates);
  const highQuality = sortedByQuality.slice(
    0,
    Math.min(
      sortedByQuality.length,
      termLimit * KEYWORD_PARAMS.selection.highQualityPoolMultiplier,
    ),
  );
  const selected = [];
  const selectedKeys = new Set();

  for (const candidate of pickBalancedCandidates(highQuality, termLimit)) {
    const key = candidate.term.toLowerCase();

    if (selectedKeys.has(key)) {
      continue;
    }

    selected.push(candidate);
    selectedKeys.add(key);
  }

  if (selected.length < Math.min(termLimit, highQuality.length)) {
    for (const candidate of highQuality) {
      const key = candidate.term.toLowerCase();

      if (selectedKeys.has(key) || overlapsSelectedCandidate(candidate, selected)) {
        continue;
      }

      selected.push(candidate);
      selectedKeys.add(key);

      if (selected.length >= termLimit) {
        break;
      }
    }
  }

  return selected.sort(compareStudyCandidates).slice(0, termLimit);
}

function pickBalancedCandidates(candidates, limit) {
  if (candidates.length <= limit) {
    return candidates;
  }

  const sortedByPosition = [...candidates].sort((left, right) => left.start - right.start);
  const picked = [];
  const usedIndexes = new Set();

  for (let bucket = 0; bucket < limit; bucket += 1) {
    const bucketStart = Math.floor((bucket * sortedByPosition.length) / limit);
    const bucketEnd = Math.max(
      bucketStart + 1,
      Math.floor(((bucket + 1) * sortedByPosition.length) / limit),
    );
    const bucketCandidates = sortedByPosition
      .slice(bucketStart, bucketEnd)
      .map((candidate, offset) => ({
        candidate,
        index: bucketStart + offset,
      }))
      .filter((entry) => !usedIndexes.has(entry.index));

    bucketCandidates.sort((left, right) =>
      compareStudyCandidates(left.candidate, right.candidate),
    );

    if (bucketCandidates[0]) {
      picked.push(bucketCandidates[0].candidate);
      usedIndexes.add(bucketCandidates[0].index);
    }
  }

  return picked;
}

function compareStudyCandidates(left, right) {
  if (left.score !== right.score) {
    return left.score - right.score;
  }

  const leftSpecificity = getSpecificityScore(left.term);
  const rightSpecificity = getSpecificityScore(right.term);

  if (leftSpecificity !== rightSpecificity) {
    return rightSpecificity - leftSpecificity;
  }

  if (left.start !== right.start) {
    return left.start - right.start;
  }

  return left.term.length - right.term.length;
}

function getSpecificityScore(term) {
  if (looksLikeProgrammingTerm(term)) {
    return KEYWORD_PARAMS.specificity.programmingTerm;
  }

  if (isKnownChineseStudyTerm(term)) {
    return KEYWORD_PARAMS.specificity.knownStudyTerm;
  }

  if (isChineseTerm(term)) {
    return Math.min(term.length, KEYWORD_PARAMS.specificity.maxChineseTerm);
  }

  return Math.min(
    term.length / KEYWORD_PARAMS.specificity.englishLengthDivisor,
    KEYWORD_PARAMS.specificity.maxEnglishTerm,
  );
}

function overlapsSelectedCandidate(candidate, selectedCandidates) {
  return selectedCandidates.some(
    (selected) =>
      candidate.start < selected.end &&
      candidate.end > selected.start &&
      (isChineseTerm(candidate.term) || isChineseTerm(selected.term)),
  );
}

function isChineseTerm(term) {
  return /^[\u4e00-\u9fff]+$/.test(term);
}

function looksLikeBoundaryFragment(term, candidate) {
  if (!isChineseTerm(term) || candidate.source !== "loose-chinese") {
    return false;
  }

  return (
    term.length <= KEYWORD_PARAMS.candidate.boundaryFragmentLength ||
    containsKnownChineseStudyTerm(term)
  ) && !(
    CHINESE_CORE_NOUNS.has(term) ||
    CHINESE_TYPE_NOUNS.has(term) ||
    isKnownChineseStudyTerm(term)
  );
}

function containsKnownChineseStudyTerm(term) {
  const lowerTerm = term.toLowerCase();
  return CHINESE_STUDY_TERMS.some(
    (knownTerm) =>
      knownTerm.toLowerCase() !== lowerTerm &&
      lowerTerm.includes(knownTerm.toLowerCase()),
  );
}

function areSameScriptFamily(leftTerm, rightTerm) {
  return (
    (isChineseTerm(leftTerm) && isChineseTerm(rightTerm)) ||
    (!isChineseTerm(leftTerm) && !isChineseTerm(rightTerm))
  );
}

function looksLikeProgrammingTerm(term) {
  return (
    /[_.$]/.test(term) ||
    /\b[A-Z][a-z]+[A-Z][A-Za-z]*\b/.test(term) ||
    /\b(API|DOM|JSON|HTTP|CSS|HTML|Python|JavaScript|FastAPI|Pydantic|React|Vue|Node|SQL)\b/i.test(term)
  );
}

function mergeKeywordParams(defaultParams, overrideParams) {
  if (!overrideParams || typeof overrideParams !== "object") {
    return defaultParams;
  }

  const mergedParams = { ...defaultParams };

  for (const [sectionName, sectionValue] of Object.entries(overrideParams)) {
    if (
      sectionValue &&
      typeof sectionValue === "object" &&
      !Array.isArray(sectionValue) &&
      defaultParams[sectionName] &&
      typeof defaultParams[sectionName] === "object"
    ) {
      mergedParams[sectionName] = {
        ...defaultParams[sectionName],
        ...sectionValue,
      };
    } else {
      mergedParams[sectionName] = sectionValue;
    }
  }

  return mergedParams;
}

function getKeywordRulesSnapshot() {
  return {
    params: KEYWORD_PARAMS,
    stopWords: [...STOP_WORDS],
    chineseTermEndings: [...CHINESE_TERM_ENDINGS],
    chineseSpecializedEndings: [...CHINESE_SPECIALIZED_ENDINGS],
    chineseSpecializedMarkers: [...CHINESE_SPECIALIZED_MARKERS],
    chineseBadEdgeChars: [...CHINESE_BAD_EDGE_CHARS],
    chineseWeakTerms: [...CHINESE_WEAK_TERMS],
    chineseCoreNouns: [...CHINESE_CORE_NOUNS],
    chineseTypeNouns: [...CHINESE_TYPE_NOUNS],
    chineseSplitWords: [...CHINESE_SPLIT_WORDS],
    chineseStudyTerms: [...CHINESE_STUDY_TERMS],
  };
}

  const api = {
    extractStudyTerms,
    analyzeStudyTerms,
    collectStudyCandidates,
    looksLikeProgrammingTerm,
    getKeywordRulesSnapshot,
  };

  root.SBCKeywordRules = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
