import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type {
  DocumentBlock,
  TeachingModuleDocument,
} from "../document-structure";
import {
  DEFAULT_DOCUMENT_TEMPLATE,
  type DocumentTemplateConfig,
} from "../document-template";

export interface RenderDocxOptions {
  template?: DocumentTemplateConfig;
  logo?: {
    bytes: Uint8Array;
    type: "png" | "jpg" | "webp";
  } | null;
}

const ptToHalfPt = (pt: number) => Math.round(pt * 2);

function makeBorders(colorHex: string) {
  const border = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: colorHex,
  };
  return {
    top: border,
    bottom: border,
    left: border,
    right: border,
  };
}

function buildTableFromMatrix(
  headers: string[],
  rows: string[][],
  template: DocumentTemplateConfig
): Table {
  const borders = makeBorders(template.colors.borderHex);
  const colWidthPct = Math.floor(100 / Math.max(headers.length, 1));

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (header) =>
        new TableCell({
          borders,
          width: { size: colWidthPct, type: WidthType.PERCENTAGE },
          shading: {
            type: ShadingType.CLEAR,
            fill: template.colors.headerBgHex,
          },
          margins: { top: 80, bottom: 80, left: 100, right: 100 },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: header,
                  bold: true,
                  size: ptToHalfPt(template.fonts.bodySizePt - 0.5),
                  font: template.fonts.docxFamily,
                  color: template.colors.primaryHex,
                }),
              ],
            }),
          ],
        })
    ),
  });

  const bodyRows = rows.map(
    (row) =>
      new TableRow({
        children: row.map(
          (cellText) =>
            new TableCell({
              borders,
              width: { size: colWidthPct, type: WidthType.PERCENTAGE },
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: cellText || "-",
                      size: ptToHalfPt(template.fonts.bodySizePt - 0.5),
                      font: template.fonts.docxFamily,
                      color: template.colors.textHex,
                    }),
                  ],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

function renderBlock(
  block: DocumentBlock,
  template: DocumentTemplateConfig
): Array<Paragraph | Table> {
  switch (block.type) {
    case "heading":
      return [
        new Paragraph({
          heading:
            block.level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3,
          spacing: { before: 140, after: 60 },
          children: [
            new TextRun({
              text: block.text,
              bold: true,
              size: ptToHalfPt(
                block.level === 2
                  ? template.fonts.heading2SizePt
                  : template.fonts.bodySizePt + 0.5
              ),
              font: template.fonts.docxFamily,
              color: template.colors.textHex,
            }),
          ],
        }),
      ];
    case "paragraph":
      return [
        new Paragraph({
          spacing: { after: 80, line: 276 },
          children: [
            new TextRun({
              text: block.text,
              size: ptToHalfPt(template.fonts.bodySizePt),
              font: template.fonts.docxFamily,
              color: template.colors.textHex,
            }),
          ],
        }),
      ];
    case "bullet_list":
      return block.items.map(
        (item) =>
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40, line: 260 },
            children: [
              new TextRun({
                text: item,
                size: ptToHalfPt(template.fonts.bodySizePt),
                font: template.fonts.docxFamily,
                color: template.colors.textHex,
              }),
            ],
          })
      );
    case "numbered_list":
      return block.items.map(
        (item, idx) =>
          new Paragraph({
            indent: { left: 360, hanging: 240 },
            spacing: { after: 40, line: 260 },
            children: [
              new TextRun({
                text: `${idx + 1}. `,
                bold: true,
                size: ptToHalfPt(template.fonts.bodySizePt),
                font: template.fonts.docxFamily,
                color: template.colors.primaryHex,
              }),
              new TextRun({
                text: item,
                size: ptToHalfPt(template.fonts.bodySizePt),
                font: template.fonts.docxFamily,
                color: template.colors.textHex,
              }),
            ],
          })
      );
    case "code":
      return [
        new Paragraph({
          spacing: { before: 80, after: 80 },
          shading: {
            type: ShadingType.CLEAR,
            fill: template.colors.surfaceHex,
          },
          border: {
            left: {
              style: BorderStyle.SINGLE,
              size: 12,
              color: template.colors.primaryHex,
            },
          },
          indent: { left: 160, right: 160 },
          children: block.text.split("\n").map(
            (line, i) =>
              new TextRun({
                text: line,
                break: i > 0 ? 1 : undefined,
                font: template.fonts.codeFamily,
                size: ptToHalfPt(template.fonts.codeSizePt),
                color: template.colors.textHex,
              })
          ),
        }),
      ];
    case "table":
      return [
        buildTableFromMatrix(block.headers, block.rows, template),
        new Paragraph({ spacing: { after: 80 }, children: [] }),
      ];
  }
}

function makeSectionHeading(
  numberLabel: string,
  title: string,
  template: DocumentTemplateConfig
): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 240, after: 100 },
    border: {
      bottom: {
        style: BorderStyle.SINGLE,
        size: 6,
        color: template.colors.primaryHex,
      },
    },
    children: [
      new TextRun({
        text: `${numberLabel} ${title}`,
        bold: true,
        size: ptToHalfPt(template.fonts.heading1SizePt),
        font: template.fonts.docxFamily,
        color: template.colors.primaryHex,
      }),
    ],
  });
}

export async function renderModuleToDocx(
  docModel: TeachingModuleDocument,
  options?: RenderDocxOptions
): Promise<Buffer> {
  const template = options?.template ?? DEFAULT_DOCUMENT_TEMPLATE;
  const children: Array<Paragraph | Table> = [];

  // Kop / Identitas Sekolah
  if (options?.logo && options.logo.type !== "webp") {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
        children: [
          new ImageRun({
            data: options.logo.bytes,
            type: options.logo.type === "jpg" ? "jpg" : "png",
            transformation: { width: 64, height: 64 },
          }),
        ],
      })
    );
  }

  if (docModel.school.school_name) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: docModel.school.school_name.toUpperCase(),
            bold: true,
            size: ptToHalfPt(13),
            font: template.fonts.docxFamily,
            color: template.colors.textHex,
          }),
        ],
      })
    );
  }

  if (docModel.school.school_address) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: docModel.school.school_address,
            size: ptToHalfPt(template.fonts.smallSizePt),
            font: template.fonts.docxFamily,
            color: template.colors.mutedHex,
          }),
        ],
      })
    );
  }

  // Judul Modul Ajar
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 40 },
      border: {
        top: {
          style: BorderStyle.SINGLE,
          size: 12,
          color: template.colors.primaryHex,
        },
      },
      children: [
        new TextRun({
          text: `MODUL AJAR ${docModel.metadata.subject.toUpperCase()}`,
          bold: true,
          size: ptToHalfPt(template.fonts.titleSizePt),
          font: template.fonts.docxFamily,
          color: template.colors.primaryHex,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: docModel.metadata.module_title,
          bold: true,
          size: ptToHalfPt(12),
          font: template.fonts.docxFamily,
          color: template.colors.textHex,
        }),
      ],
    })
  );

  // Ringkasan Identitas Cepat
  children.push(
    buildTableFromMatrix(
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
      template
    ),
    new Paragraph({ spacing: { after: 120 }, children: [] })
  );

  // A. Tujuan Pembelajaran Proyek
  let secIdx = 1;
  if (docModel.objectives.length > 0) {
    children.push(
      makeSectionHeading(`${secIdx}.`, "Daftar Tujuan Pembelajaran (TP)", template),
      buildTableFromMatrix(
        ["Kode TP", "Deskripsi Tujuan Pembelajaran"],
        docModel.objectives.map((o) => [o.code, o.description]),
        template
      ),
      new Paragraph({ spacing: { after: 120 }, children: [] })
    );
    secIdx += 1;
  }

  // B. 12 Bagian Modul Ajar
  for (const sec of docModel.sections) {
    children.push(makeSectionHeading(`${secIdx}.`, sec.title, template));
    if (sec.blocks.length === 0) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: "(Bagian ini belum diisi.)",
              italics: true,
              size: ptToHalfPt(template.fonts.bodySizePt),
              font: template.fonts.docxFamily,
              color: template.colors.mutedHex,
            }),
          ],
        })
      );
    } else {
      for (const block of sec.blocks) {
        children.push(...renderBlock(block, template));
      }
    }
    secIdx += 1;
  }

  // C. Rincian Aktivitas Learning Designer
  if (docModel.activities.length > 0) {
    children.push(
      makeSectionHeading(
        `${secIdx}.`,
        `Rincian Aktivitas Pembelajaran (Total ${docModel.total_activity_minutes} Menit)`,
        template
      ),
      buildTableFromMatrix(
        ["No", "Tahap", "Aktivitas & Instruksi", "Durasi", "TP"],
        docModel.activities.map((a) => [
          String(a.sequence_number),
          a.stage_label,
          `${a.title}\n${a.instructions}`,
          `${a.duration_minutes} mnt`,
          a.tp_codes.join(", ") || "-",
        ]),
        template
      ),
      new Paragraph({ spacing: { after: 120 }, children: [] })
    );
    secIdx += 1;
  }

  // D. Lampiran Asesmen & Rubrik
  if (docModel.assessments.length > 0) {
    children.push(
      makeSectionHeading(`${secIdx}.`, "Lampiran Instrumen Asesmen & Rubrik", template)
    );
    for (const asm of docModel.assessments) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 140, after: 60 },
          children: [
            new TextRun({
              text: `${asm.title} (${asm.assessment_type_label} — Total Skor: ${asm.total_score})`,
              bold: true,
              size: ptToHalfPt(template.fonts.heading2SizePt),
              font: template.fonts.docxFamily,
              color: template.colors.textHex,
            }),
          ],
        })
      );

      if (asm.description) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: asm.description,
                italics: true,
                size: ptToHalfPt(template.fonts.bodySizePt),
                font: template.fonts.docxFamily,
                color: template.colors.mutedHex,
              }),
            ],
          })
        );
      }

      if (asm.questions.length > 0) {
        children.push(
          buildTableFromMatrix(
            ["No", "Jenis", "Pertanyaan", "Kunci & Pembahasan", "Skor / TP"],
            asm.questions.map((q) => {
              const qText =
                q.options.length > 0
                  ? `${q.question}\nOpsi: ${q.options.join(" | ")}`
                  : q.question;
              const ansText = [
                q.answer_key ? `Kunci: ${q.answer_key}` : "",
                q.explanation ? `Pembahasan: ${q.explanation}` : "",
              ]
                .filter(Boolean)
                .join("\n");
              return [
                String(q.sequence_number),
                q.question_type_label,
                qText,
                ansText || "-",
                `${q.score} (${q.tp_codes.join(", ") || "-"})`,
              ];
            }),
            template
          ),
          new Paragraph({ spacing: { after: 80 }, children: [] })
        );
      }

      if (asm.rubric && asm.rubric.criteria.length > 0) {
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 40 },
            children: [
              new TextRun({
                text: /^rubrik\b/i.test(asm.rubric.title.trim())
                  ? asm.rubric.title.trim()
                  : `Rubrik: ${asm.rubric.title.trim()}`,
                bold: true,
                size: ptToHalfPt(template.fonts.bodySizePt),
                font: template.fonts.docxFamily,
                color: template.colors.textHex,
              }),
            ],
          }),
          buildTableFromMatrix(
            ["Kriteria", "Bobot", "Level & Deskriptor"],
            asm.rubric.criteria.map((c) => [
              c.name,
              c.weight,
              c.levels.join("\n"),
            ]),
            template
          ),
          new Paragraph({ spacing: { after: 80 }, children: [] })
        );
      }
    }
  }

  // E. Lembar Pengesahan / Tanda Tangan
  children.push(
    new Paragraph({
      spacing: { before: 280, after: 80 },
      children: [
        new TextRun({
          text: "Pengesahan Perangkat Pembelajaran",
          bold: true,
          size: ptToHalfPt(template.fonts.heading2SizePt),
          font: template.fonts.docxFamily,
          color: template.colors.primaryHex,
        }),
      ],
    }),
    buildTableFromMatrix(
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
      ],
      template
    )
  );

  const headerText = [
    docModel.school.school_name,
    docModel.metadata.module_title,
  ]
    .filter(Boolean)
    .join(" — ");

  const docxDoc = new Document({
    creator: docModel.school.teacher_name || "Teaching OS",
    title: docModel.metadata.module_title,
    description: `Modul ajar ${docModel.metadata.subject} (${docModel.metadata.education_level} Fase ${docModel.metadata.phase})`,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: template.page.widthTwips,
              height: template.page.heightTwips,
            },
            margin: {
              top: template.page.marginTopTwips,
              bottom: template.page.marginBottomTwips,
              left: template.page.marginLeftTwips,
              right: template.page.marginRightTwips,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: headerText,
                    size: ptToHalfPt(template.fonts.smallSizePt),
                    font: template.fonts.docxFamily,
                    color: template.colors.mutedHex,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: "Teaching OS · Halaman ",
                    size: ptToHalfPt(template.fonts.smallSizePt),
                    font: template.fonts.docxFamily,
                    color: template.colors.mutedHex,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: ptToHalfPt(template.fonts.smallSizePt),
                    font: template.fonts.docxFamily,
                    color: template.colors.mutedHex,
                  }),
                  new TextRun({
                    text: " dari ",
                    size: ptToHalfPt(template.fonts.smallSizePt),
                    font: template.fonts.docxFamily,
                    color: template.colors.mutedHex,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: ptToHalfPt(template.fonts.smallSizePt),
                    font: template.fonts.docxFamily,
                    color: template.colors.mutedHex,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(docxDoc));
}
