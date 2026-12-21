import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import type {
  DocumentBlock,
  TeachingModuleDocument,
} from "../document-structure";
import {
  DEFAULT_DOCUMENT_TEMPLATE,
  type DocumentTemplateConfig,
} from "../document-template";

export interface RenderPdfOptions {
  template?: DocumentTemplateConfig;
  logo?: {
    bytes: Uint8Array;
    type: "png" | "jpg" | "webp";
  } | null;
}

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r || 0, g || 0, b || 0);
}

/**
 * pdf-lib StandardFonts menggunakan WinAnsi encoding.
 * Sanitasi karakter non-WinAnsi agar tidak melempar error saat rendering.
 */
function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF\n\t]/g, " ");
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizeWinAnsi(text);
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = "";

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) lines.push(currentLine);
        if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
          currentLine = word;
        } else {
          // Pecah kata yang sangat panjang (mis. URL)
          let chunk = "";
          for (const ch of word) {
            const next = chunk + ch;
            if (font.widthOfTextAtSize(next, fontSize) <= maxWidth) {
              chunk = next;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          currentLine = chunk;
        }
      }
    }
    if (currentLine) lines.push(currentLine);
  }

  return lines;
}

export async function renderModuleToPdf(
  docModel: TeachingModuleDocument,
  options?: RenderPdfOptions
): Promise<Buffer> {
  const template = options?.template ?? DEFAULT_DOCUMENT_TEMPLATE;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeWinAnsi(docModel.metadata.module_title));
  pdfDoc.setAuthor(sanitizeWinAnsi(docModel.school.teacher_name || "Teaching OS"));
  pdfDoc.setCreator("Teaching OS Document Engine");

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const primaryColor = hexToRgb(template.colors.primaryHex);
  const textColor = hexToRgb(template.colors.textHex);
  const mutedColor = hexToRgb(template.colors.mutedHex);
  const borderColor = hexToRgb(template.colors.borderHex);
  const surfaceColor = hexToRgb(template.colors.surfaceHex);
  const headerBgColor = hexToRgb(template.colors.headerBgHex);

  const pageWidth = template.page.widthPt;
  const pageHeight = template.page.heightPt;
  const marginLeft = template.page.marginLeftPt;
  const marginRight = template.page.marginRightPt;
  const marginTop = template.page.marginTopPt;
  const marginBottom = template.page.marginBottomPt;
  const contentWidth = pageWidth - marginLeft - marginRight;

  const pages: PDFPage[] = [];
  let page: PDFPage = pdfDoc.addPage([pageWidth, pageHeight]);
  pages.push(page);
  let y = pageHeight - marginTop;

  function addPage() {
    page = pdfDoc.addPage([pageWidth, pageHeight]);
    pages.push(page);
    y = pageHeight - marginTop;
  }

  function ensureSpace(heightNeeded: number) {
    if (y - heightNeeded < marginBottom) {
      addPage();
    }
  }

  function drawWrappedLines(
    text: string,
    opts: {
      font?: PDFFont;
      size?: number;
      color?: ReturnType<typeof rgb>;
      indent?: number;
      lineHeightFactor?: number;
      afterSpace?: number;
    } = {}
  ) {
    const font = opts.font ?? fontRegular;
    const size = opts.size ?? template.fonts.bodySizePt;
    const color = opts.color ?? textColor;
    const indent = opts.indent ?? 0;
    const lineHeight = size * (opts.lineHeightFactor ?? 1.4);
    const lines = wrapText(text, font, size, contentWidth - indent);

    for (const line of lines) {
      ensureSpace(lineHeight);
      if (line) {
        page.drawText(line, {
          x: marginLeft + indent,
          y: y - size,
          size,
          font,
          color,
        });
      }
      y -= lineHeight;
    }

    if (opts.afterSpace) {
      y -= opts.afterSpace;
    }
  }

  function drawCenteredLine(
    text: string,
    font: PDFFont,
    size: number,
    color: ReturnType<typeof rgb>,
    afterSpace = 4
  ) {
    const safe = sanitizeWinAnsi(text);
    const lines = wrapText(safe, font, size, contentWidth);
    const lineHeight = size * 1.35;
    for (const line of lines) {
      ensureSpace(lineHeight);
      const w = font.widthOfTextAtSize(line, size);
      page.drawText(line, {
        x: marginLeft + Math.max(0, (contentWidth - w) / 2),
        y: y - size,
        size,
        font,
        color,
      });
      y -= lineHeight;
    }
    y -= afterSpace;
  }

  function drawSectionHeading(numberLabel: string, title: string) {
    // Pastikan heading tidak tertinggal sendiri di dasar halaman (orphan heading)
    ensureSpace(72);
    y -= 10;
    const size = template.fonts.heading1SizePt;
    drawWrappedLines(`${numberLabel} ${title}`, {
      font: fontBold,
      size,
      color: primaryColor,
      afterSpace: 2,
    });
    page.drawLine({
      start: { x: marginLeft, y: y + 2 },
      end: { x: pageWidth - marginRight, y: y + 2 },
      thickness: 1,
      color: primaryColor,
    });
    y -= 8;
  }

  function drawKeyValueTable(
    headers: string[],
    rows: string[][],
    columnRatios?: number[]
  ) {
    const colCount = Math.max(headers.length, 1);
    const ratioSum =
      columnRatios && columnRatios.length === colCount
        ? columnRatios.reduce((a, b) => a + b, 0)
        : 0;
    const colWidths =
      columnRatios && columnRatios.length === colCount && ratioSum > 0
        ? columnRatios.map((r) => (r / ratioSum) * contentWidth)
        : Array.from({ length: colCount }, () => contentWidth / colCount);
    const colOffsets: number[] = [];
    let runningX = marginLeft;
    for (const w of colWidths) {
      colOffsets.push(runningX);
      runningX += w;
    }

    const fontSize = template.fonts.bodySizePt - 1;
    const cellPad = 5;
    const lineHeight = fontSize * 1.35;

    // Header
    const headerHeight = lineHeight + cellPad * 2;
    ensureSpace(headerHeight + 12);
    page.drawRectangle({
      x: marginLeft,
      y: y - headerHeight,
      width: contentWidth,
      height: headerHeight,
      color: headerBgColor,
      borderColor,
      borderWidth: 0.5,
    });
    headers.forEach((h, i) => {
      const text = sanitizeWinAnsi(h);
      const cellLines = wrapText(
        text,
        fontBold,
        fontSize,
        colWidths[i] - cellPad * 2
      );
      page.drawText(cellLines[0] ?? "", {
        x: colOffsets[i] + cellPad,
        y: y - cellPad - fontSize,
        size: fontSize,
        font: fontBold,
        color: primaryColor,
      });
      if (i > 0) {
        page.drawLine({
          start: { x: colOffsets[i], y },
          end: { x: colOffsets[i], y: y - headerHeight },
          thickness: 0.5,
          color: borderColor,
        });
      }
    });
    y -= headerHeight;

    // Body rows
    for (const row of rows) {
      const wrappedCols = headers.map((_, i) =>
        wrapText(
          row[i] || "-",
          fontRegular,
          fontSize,
          colWidths[i] - cellPad * 2
        )
      );
      const maxLines = Math.max(1, ...wrappedCols.map((c) => c.length));
      const rowHeight = maxLines * lineHeight + cellPad * 2;

      if (rowHeight < pageHeight - marginTop - marginBottom) {
        ensureSpace(rowHeight);
      } else {
        ensureSpace(lineHeight + cellPad * 2);
      }

      page.drawRectangle({
        x: marginLeft,
        y: y - rowHeight,
        width: contentWidth,
        height: rowHeight,
        borderColor,
        borderWidth: 0.5,
      });

      wrappedCols.forEach((lines, i) => {
        if (i > 0) {
          page.drawLine({
            start: { x: colOffsets[i], y },
            end: { x: colOffsets[i], y: y - rowHeight },
            thickness: 0.5,
            color: borderColor,
          });
        }
        lines.forEach((line, li) => {
          if (line) {
            page.drawText(line, {
              x: colOffsets[i] + cellPad,
              y: y - cellPad - fontSize - li * lineHeight,
              size: fontSize,
              font: fontRegular,
              color: textColor,
            });
          }
        });
      });

      y -= rowHeight;
    }

    y -= 10;
  }

  function renderBlock(block: DocumentBlock) {
    switch (block.type) {
      case "heading":
        drawWrappedLines(block.text, {
          font: fontBold,
          size:
            block.level === 2
              ? template.fonts.heading2SizePt
              : template.fonts.bodySizePt + 0.5,
          afterSpace: 3,
        });
        break;
      case "paragraph":
        drawWrappedLines(block.text, { afterSpace: 5 });
        break;
      case "bullet_list":
        for (const item of block.items) {
          drawWrappedLines(`- ${item}`, { indent: 12, afterSpace: 2 });
        }
        y -= 3;
        break;
      case "numbered_list":
        block.items.forEach((item, idx) => {
          drawWrappedLines(`${idx + 1}. ${item}`, { indent: 12, afterSpace: 2 });
        });
        y -= 3;
        break;
      case "code": {
        const lines = wrapText(
          block.text,
          fontMono,
          template.fonts.codeSizePt,
          contentWidth - 16
        );
        const lh = template.fonts.codeSizePt * 1.35;
        const boxH = lines.length * lh + 10;
        ensureSpace(Math.min(boxH, 120));
        page.drawRectangle({
          x: marginLeft,
          y: y - boxH,
          width: contentWidth,
          height: boxH,
          color: surfaceColor,
          borderColor,
          borderWidth: 0.5,
        });
        let cy = y - 5 - template.fonts.codeSizePt;
        for (const line of lines) {
          page.drawText(line, {
            x: marginLeft + 8,
            y: cy,
            size: template.fonts.codeSizePt,
            font: fontMono,
            color: textColor,
          });
          cy -= lh;
        }
        y -= boxH + 6;
        break;
      }
      case "table":
        drawKeyValueTable(block.headers, block.rows);
        break;
    }
  }

  // Logo sekolah opsional (PNG/JPEG) — halaman pertama sudah diinisialisasi di atas
  if (options?.logo && (options.logo.type === "png" || options.logo.type === "jpg")) {
    try {
      const embedded =
        options.logo.type === "png"
          ? await pdfDoc.embedPng(options.logo.bytes)
          : await pdfDoc.embedJpg(options.logo.bytes);
      const dims = embedded.scaleToFit(56, 56);
      page.drawImage(embedded, {
        x: marginLeft + (contentWidth - dims.width) / 2,
        y: y - dims.height,
        width: dims.width,
        height: dims.height,
      });
      y -= dims.height + 8;
    } catch {
      // Abaikan logo rusak agar ekspor PDF tetap berhasil
    }
  }

  // Kop sekolah
  if (docModel.school.school_name) {
    drawCenteredLine(
      docModel.school.school_name.toUpperCase(),
      fontBold,
      13,
      textColor,
      2
    );
  }
  if (docModel.school.school_address) {
    drawCenteredLine(
      docModel.school.school_address,
      fontRegular,
      template.fonts.smallSizePt,
      mutedColor,
      6
    );
  }

  page.drawLine({
    start: { x: marginLeft, y },
    end: { x: pageWidth - marginRight, y },
    thickness: 1.5,
    color: primaryColor,
  });
  y -= 14;

  // Judul utama
  drawCenteredLine(
    `MODUL AJAR ${docModel.metadata.subject.toUpperCase()}`,
    fontBold,
    template.fonts.titleSizePt,
    primaryColor,
    4
  );
  drawCenteredLine(docModel.metadata.module_title, fontBold, 12, textColor, 14);

  drawKeyValueTable(
    ["Informasi", "Detail"],
    [
      ["Proyek Pembelajaran", docModel.metadata.project_name],
      [
        "Jenjang / Fase / Kelas",
        `${docModel.metadata.education_level} / Fase ${docModel.metadata.phase} / Kelas ${docModel.metadata.grade}`,
      ],
      ["Materi / Topik", docModel.metadata.topic],
      ["Alokasi Waktu", `${docModel.metadata.allocation_minutes} menit`],
      ["Model Pembelajaran", docModel.metadata.learning_model],
      ["Versi Modul", `v${docModel.metadata.module_version}`],
    ],
    [0.34, 0.66]
  );

  let secIdx = 1;
  if (docModel.objectives.length > 0) {
    drawSectionHeading(`${secIdx}.`, "Daftar Tujuan Pembelajaran (TP)");
    drawKeyValueTable(
      ["Kode TP", "Deskripsi Tujuan Pembelajaran"],
      docModel.objectives.map((o) => [o.code, o.description]),
      [0.2, 0.8]
    );
    secIdx += 1;
  }

  for (const sec of docModel.sections) {
    drawSectionHeading(`${secIdx}.`, sec.title);
    if (sec.blocks.length === 0) {
      drawWrappedLines("(Bagian ini belum diisi.)", {
        font: fontItalic,
        color: mutedColor,
        afterSpace: 6,
      });
    } else {
      for (const block of sec.blocks) {
        renderBlock(block);
      }
    }
    secIdx += 1;
  }

  if (docModel.activities.length > 0) {
    drawSectionHeading(
      `${secIdx}.`,
      `Rincian Aktivitas Pembelajaran (Total ${docModel.total_activity_minutes} Menit)`
    );
    drawKeyValueTable(
      ["No", "Tahap", "Aktivitas", "Durasi", "TP"],
      docModel.activities.map((a) => [
        String(a.sequence_number),
        a.stage_label,
        `${a.title}: ${a.instructions}`,
        `${a.duration_minutes} mnt`,
        a.tp_codes.join(", ") || "-",
      ]),
      [0.07, 0.14, 0.49, 0.13, 0.17]
    );
    secIdx += 1;
  }

  if (docModel.assessments.length > 0) {
    drawSectionHeading(`${secIdx}.`, "Lampiran Instrumen Asesmen & Rubrik");
    for (const asm of docModel.assessments) {
      drawWrappedLines(
        `${asm.title} (${asm.assessment_type_label} - Total Skor: ${asm.total_score})`,
        { font: fontBold, size: template.fonts.heading2SizePt, afterSpace: 3 }
      );
      if (asm.description) {
        drawWrappedLines(asm.description, {
          font: fontItalic,
          color: mutedColor,
          afterSpace: 4,
        });
      }
      if (asm.questions.length > 0) {
        drawKeyValueTable(
          ["No", "Jenis", "Pertanyaan", "Kunci & Skor"],
          asm.questions.map((q) => [
            String(q.sequence_number),
            q.question_type_label,
            q.options.length > 0
              ? `${q.question} (Opsi: ${q.options.join(" | ")})`
              : q.question,
            `${q.answer_key || "-"} | Skor ${q.score} (${q.tp_codes.join(", ") || "-"})`,
          ]),
          [0.07, 0.15, 0.47, 0.31]
        );
      }
      if (asm.rubric && asm.rubric.criteria.length > 0) {
        const rubricHeading = /^rubrik\b/i.test(asm.rubric.title.trim())
          ? asm.rubric.title.trim()
          : `Rubrik: ${asm.rubric.title.trim()}`;
        drawWrappedLines(rubricHeading, {
          font: fontBold,
          afterSpace: 2,
        });
        drawKeyValueTable(
          ["Kriteria", "Bobot", "Level & Deskriptor"],
          asm.rubric.criteria.map((c) => [c.name, c.weight, c.levels.join(" | ")]),
          [0.24, 0.12, 0.64]
        );
      }
    }
  }

  // Blok pengesahan
  ensureSpace(95);
  y -= 16;
  drawWrappedLines("Pengesahan Perangkat Pembelajaran", {
    font: fontBold,
    size: template.fonts.heading2SizePt,
    color: primaryColor,
    afterSpace: 4,
  });
  drawKeyValueTable(
    ["Mengetahui, Kepala Sekolah", "Guru Mata Pelajaran"],
    [
      [
        `\n\n\n${docModel.school.principal_name || "______________________"}`,
        `\n\n\n${docModel.school.teacher_name || "______________________"}\n${
          docModel.school.teacher_nip
            ? `NIP/NUPTK: ${docModel.school.teacher_nip}`
            : ""
        }`,
      ],
    ]
  );

  // Header & Footer di setiap halaman
  const headerLabel = sanitizeWinAnsi(
    [docModel.school.school_name, docModel.metadata.module_title]
      .filter(Boolean)
      .join(" - ")
  );
  const totalPages = pages.length;

  pages.forEach((p, idx) => {
    // Header kanan atas
    if (headerLabel) {
      const hw = fontRegular.widthOfTextAtSize(
        headerLabel,
        template.fonts.smallSizePt
      );
      p.drawText(headerLabel, {
        x: Math.max(marginLeft, pageWidth - marginRight - hw),
        y: pageHeight - 30,
        size: template.fonts.smallSizePt,
        font: fontRegular,
        color: mutedColor,
      });
    }

    // Footer nomor halaman tengah bawah
    const footerText = `Teaching OS - Halaman ${idx + 1} dari ${totalPages}`;
    const fw = fontRegular.widthOfTextAtSize(
      footerText,
      template.fonts.smallSizePt
    );
    p.drawText(footerText, {
      x: marginLeft + Math.max(0, (contentWidth - fw) / 2),
      y: 28,
      size: template.fonts.smallSizePt,
      font: fontRegular,
      color: mutedColor,
    });
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
