(function initSBCKeywordParams(root) {
  "use strict";

  const params = {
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

  root.SBCKeywordParams = params;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = params;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
