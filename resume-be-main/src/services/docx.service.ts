import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  BorderStyle,
  AlignmentType,
  convertInchesToTwip,
} from 'docx';

// Professional color palette (hex without #)
const COLORS = {
  navy: '1e3a5f',       // section headers, company names, accents
  navyDark: '0f2744',   // name
  slate: '475569',      // contact, dates
  body: '334155',       // body text
  bullet: '64748b',     // bullet accent
} as const;

const FONTS = {
  heading: 'Calibri',
  body: 'Calibri',
} as const;

function sectionHeading(text: string): Paragraph {
  return new Paragraph({
    children: [
      new TextRun({
        text,
        bold: true,
        color: COLORS.navy,
        size: 26,  // 13pt
        font: FONTS.heading,
      }),
    ],
    border: {
      bottom: {
        style: BorderStyle.SINGLE,
        color: COLORS.navy,
        size: 12,
        space: 1,
      },
    },
    spacing: { before: 320, after: 160 },
  });
}

function bodyParagraph(text: string, options?: { after?: number }): Paragraph {
  return new Paragraph({
    children: [
      new TextRun({
        text,
        size: 22,  // 11pt
        color: COLORS.body,
        font: FONTS.body,
      }),
    ],
    spacing: { after: options?.after ?? 120 },
  });
}

export async function generateDocxBuffer(resumeData: any): Promise<Buffer> {
  try {
    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: convertInchesToTwip(0.6),
                right: convertInchesToTwip(0.6),
                bottom: convertInchesToTwip(0.6),
                left: convertInchesToTwip(0.6),
              },
            },
          },
          children: [
            // —— Header: Name ——
            new Paragraph({
              children: [
                new TextRun({
                  text: resumeData.name || 'Your Name',
                  bold: true,
                  color: COLORS.navyDark,
                  size: 40,  // 20pt
                  font: FONTS.heading,
                }),
              ],
              alignment: AlignmentType.CENTER,
              spacing: { after: 120 },
            }),
            // Contact line
            new Paragraph({
              children: [
                new TextRun({
                  text: [resumeData.phone, resumeData.email].filter(Boolean).join('  •  ') || 'Phone  •  Email',
                  size: 20,
                  color: COLORS.slate,
                  font: FONTS.body,
                }),
              ],
              alignment: AlignmentType.CENTER,
              spacing: { after: 80 },
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: resumeData.address || '',
                  size: 20,
                  color: COLORS.slate,
                  font: FONTS.body,
                }),
              ],
              alignment: AlignmentType.CENTER,
              spacing: { after: 280 },
            }),

            // —— Summary ——
            sectionHeading('SUMMARY'),
            bodyParagraph(resumeData.summary || '', { after: 240 }),

            // —— Skills ——
            sectionHeading('SKILLS'),
            ...(resumeData.skills || []).map((skill: string) => {
              const colonIdx = skill.indexOf(':');
              const category = colonIdx >= 0 ? skill.slice(0, colonIdx).trim() : skill;
              const items = colonIdx >= 0 ? skill.slice(colonIdx + 1).trim() : '';
              return new Paragraph({
                children: [
                  new TextRun({
                    text: category,
                    bold: true,
                    color: COLORS.navy,
                    size: 22,
                    font: FONTS.body,
                  }),
                  new TextRun({ text: items ? ': ' : '', size: 22, color: COLORS.body, font: FONTS.body }),
                  ...(items ? [new TextRun({ text: items, size: 22, color: COLORS.body, font: FONTS.body })] : []),
                ],
                spacing: { after: 80 },
              });
            }),
            new Paragraph({ spacing: { after: 240 } }),

            // —— Professional Experience ——
            sectionHeading('PROFESSIONAL EXPERIENCE'),
            ...(resumeData.experience || []).map((exp: any) => [
              new Paragraph({
                children: [
                  new TextRun({
                    text: exp.JobTitle || 'Role',
                    bold: true,
                    color: COLORS.body,
                    size: 22,
                    font: FONTS.body,
                  }),
                  new TextRun({ text: '  at  ', size: 22, color: COLORS.slate, font: FONTS.body }),
                  new TextRun({
                    text: exp.Company || '',
                    bold: true,
                    color: COLORS.navy,
                    size: 22,
                    font: FONTS.body,
                  }),
                  ...(exp.Location && exp.Location !== 'N/A'
                    ? [new TextRun({ text: `, ${exp.Location}`, size: 22, color: COLORS.slate, font: FONTS.body })]
                    : []),
                  new TextRun({
                    text: `  ·  ${exp.Dates || ''}`,
                    size: 20,
                    color: COLORS.slate,
                    font: FONTS.body,
                  }),
                ],
                spacing: { after: 60 },
              }),
              ...(exp.Responsibilities || []).map((resp: string) =>
                new Paragraph({
                  children: [
                    new TextRun({
                      text: '•  ',
                      color: COLORS.bullet,
                      size: 22,
                      font: FONTS.body,
                    }),
                    new TextRun({
                      text: resp,
                      size: 22,
                      color: COLORS.body,
                      font: FONTS.body,
                    }),
                  ],
                  indent: { left: convertInchesToTwip(0.25) },
                  spacing: { after: 80 },
                })
              ),
              new Paragraph({ spacing: { after: 200 } }),
            ]).flat(),

            // —— Education ——
            sectionHeading('EDUCATION'),
            ...(resumeData.education || []).flatMap((edu: any) => [
              new Paragraph({
                children: [
                  new TextRun({
                    text: edu.Degree || '',
                    bold: true,
                    color: COLORS.navy,
                    size: 22,
                    font: FONTS.body,
                  }),
                  new TextRun({ text: '  —  ', size: 22, color: COLORS.body, font: FONTS.body }),
                  new TextRun({ text: edu.Institution || '', size: 22, color: COLORS.body, font: FONTS.body }),
                  ...(edu.Location ? [new TextRun({ text: `, ${edu.Location}`, size: 22, color: COLORS.body, font: FONTS.body })] : []),
                  ...(edu.GraduationDate ? [new TextRun({ text: `  ·  ${edu.GraduationDate}`, size: 20, color: COLORS.slate, font: FONTS.body })] : []),
                ],
                spacing: { after: 60 },
              }),
              ...(edu.RelevantCoursework?.length
                ? [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: `Relevant Coursework: ${edu.RelevantCoursework.join(', ')}`,
                          size: 20,
                          color: COLORS.slate,
                          font: FONTS.body,
                        }),
                      ],
                      indent: { left: convertInchesToTwip(0.25) },
                      spacing: { after: 160 },
                    }),
                  ]
                : []),
            ]),

            // —— Languages (only if user provided) ——
            ...(resumeData.languages?.length
              ? [
                  sectionHeading('LANGUAGES'),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: (resumeData.languages as string[]).join(', '),
                        size: 22,
                        color: COLORS.body,
                        font: FONTS.body,
                      }),
                    ],
                    spacing: { after: 240 },
                  }),
                ]
              : []),

            // —— Certifications ——
            ...(resumeData.certifications?.length
              ? [
                  sectionHeading('CERTIFICATIONS'),
                  ...resumeData.certifications.map((cert: any) =>
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: '•  ',
                          color: COLORS.bullet,
                          size: 22,
                          font: FONTS.body,
                        }),
                        new TextRun({
                          text: [cert.CertificationName, cert.IssuedBy, cert.IssueDate].filter(Boolean).join('  ·  ') || cert.CertificationName,
                          size: 22,
                          color: COLORS.body,
                          font: FONTS.body,
                        }),
                      ],
                      indent: { left: convertInchesToTwip(0.25) },
                      spacing: { after: 80 },
                    })
                  ),
                ]
              : []),
          ],
        },
      ],
      styles: {
        default: {
          document: {
            run: {
              font: FONTS.body,
              size: 22,
            },
          },
        },
      },
    });
    const buffer = await Packer.toBuffer(doc);
    return buffer;
  } catch (error) {
    console.log(error);
    throw new Error("Doc Generating Error");
  }
} 