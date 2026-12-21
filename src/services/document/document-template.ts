/**
 * Konfigurasi template & desain visual dokumen ekspor (terpisah dari data & renderer).
 */
export interface DocumentTemplateConfig {
  page: {
    widthPt: number;
    heightPt: number;
    marginTopPt: number;
    marginBottomPt: number;
    marginLeftPt: number;
    marginRightPt: number;
    // Twips untuk DOCX (1 pt = 20 twips)
    widthTwips: number;
    heightTwips: number;
    marginTopTwips: number;
    marginBottomTwips: number;
    marginLeftTwips: number;
    marginRightTwips: number;
  };
  colors: {
    primaryHex: string;
    secondaryHex: string;
    textHex: string;
    mutedHex: string;
    borderHex: string;
    surfaceHex: string;
    headerBgHex: string;
  };
  fonts: {
    docxFamily: string;
    codeFamily: string;
    titleSizePt: number;
    heading1SizePt: number;
    heading2SizePt: number;
    bodySizePt: number;
    smallSizePt: number;
    codeSizePt: number;
  };
}

const ptToTwips = (pt: number) => Math.round(pt * 20);

export const DEFAULT_DOCUMENT_TEMPLATE: DocumentTemplateConfig = {
  page: {
    // A4: 210mm x 297mm = 595.28pt x 841.89pt
    widthPt: 595.28,
    heightPt: 841.89,
    marginTopPt: 56.7, // ~2 cm
    marginBottomPt: 56.7,
    marginLeftPt: 64, // ~2.25 cm
    marginRightPt: 56.7,
    widthTwips: 11906,
    heightTwips: 16838,
    marginTopTwips: ptToTwips(56.7),
    marginBottomTwips: ptToTwips(56.7),
    marginLeftTwips: ptToTwips(64),
    marginRightTwips: ptToTwips(56.7),
  },
  colors: {
    primaryHex: "4338CA", // Indigo (PRD §13.2)
    secondaryHex: "2563EB",
    textHex: "172033",
    mutedHex: "64748B",
    borderHex: "CBD5E1",
    surfaceHex: "F8FAFC",
    headerBgHex: "EEF2FF",
  },
  fonts: {
    docxFamily: "Calibri",
    codeFamily: "Courier New",
    titleSizePt: 18,
    heading1SizePt: 13,
    heading2SizePt: 11,
    bodySizePt: 10,
    smallSizePt: 8.5,
    codeSizePt: 9,
  },
};
