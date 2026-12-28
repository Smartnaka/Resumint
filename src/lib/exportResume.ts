import { jsPDF } from 'jspdf';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  BorderStyle,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ShadingType,
  TabStopType,
  TableLayoutType,
  VerticalAlign,
  convertMillimetersToTwip,
} from 'docx';
import type { ResumeDocument } from '../types/resume';
import { SECTION_LABELS } from './resumeUtils';

function hexToRgb(hex: string): [number, number, number] {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : '1E3A8A';
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function getPdfFontFamily(fontName: string): 'helvetica' | 'times' | 'courier' {
  const lower = fontName.toLowerCase();
  if (lower.includes('serif') || lower.includes('lora') || lower.includes('playfair')) {
    return 'times';
  }
  if (lower.includes('mono') || lower.includes('code')) {
    return 'courier';
  }
  return 'helvetica';
}

function safeFilename(title: string, ext: string): string {
  const clean = (title || 'resume').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${clean || 'resume'}.${ext}`;
}

/**
 * Generates a real, selectable-text, multi-page ATS-friendly PDF
 * reflecting the resume's template styling, margins, font, colors, and section order.
 */
export function exportResumeToPdf(resume: ResumeDocument): void {
  const format = resume.style.pageSize === 'letter' ? 'letter' : 'a4';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = Math.min(26, Math.max(10, resume.style.marginMm || 16));
  const contentWidth = pageWidth - margin * 2;
  const primaryRgb = hexToRgb(resume.style.primaryColor);
  const textRgb = hexToRgb(resume.style.textColor);
  const mutedRgb: [number, number, number] = [100, 116, 139];
  const font = getPdfFontFamily(resume.style.fontFamily);
  const basePt = Math.min(12.5, Math.max(8.5, resume.style.fontSize || 10));
  const lineMm = basePt * 0.3527 * (resume.style.lineHeight || 1.42);
  const sectionGap = Math.max(4, (resume.style.sectionSpacing || 16) * 0.35);

  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxW: number,
    fontSize: number,
    style: 'normal' | 'bold' | 'italic' = 'normal',
    color: [number, number, number] = textRgb
  ) => {
    if (!text.trim()) return;
    doc.setFont(font, style);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxW) as string[];
    const step = fontSize * 0.3527 * (resume.style.lineHeight || 1.4);
    for (const line of lines) {
      ensureSpace(step + 1);
      doc.text(line, x, y);
      y += step;
    }
  };

  const drawSectionTitle = (label: string) => {
    y += sectionGap * 0.85;
    ensureSpace(10);
    doc.setFont(font, 'bold');
    doc.setFontSize(basePt + 0.5);
    doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    const heading =
      resume.templateId === 'minimalist' ? label : label.toUpperCase();
    doc.text(heading, margin, y);
    y += 1.6;
    doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.setLineWidth(resume.templateId === 'corporate' ? 0.35 : 0.25);
    doc.line(margin, y, pageWidth - margin, y);
    y += lineMm * 0.9;
  };

  // ---------- Header ----------
  const isCentered = resume.templateId === 'corporate';
  const isExecutive = resume.templateId === 'executive';

  if (isExecutive) {
    doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.rect(0, 0, pageWidth, 34, 'F');
    doc.setFont(font, 'bold');
    doc.setFontSize(basePt + 12);
    doc.setTextColor(255, 255, 255);
    doc.text(resume.personal.fullName || 'Your Name', margin, 16);
    if (resume.personal.headline) {
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt + 1);
      doc.setTextColor(226, 232, 240);
      doc.text(resume.personal.headline, margin, 22.5);
    }
    const execContact = [
      resume.personal.email,
      resume.personal.phone,
      resume.personal.location,
      resume.personal.linkedin,
      resume.personal.website,
    ]
      .filter(Boolean)
      .join('  ·  ');
    if (execContact) {
      doc.setFontSize(basePt - 1.2);
      doc.setTextColor(203, 213, 225);
      const lines = doc.splitTextToSize(execContact, contentWidth) as string[];
      doc.text(lines[0], margin, 29);
    }
    y = 40;
  } else {
    doc.setFont(font, 'bold');
    doc.setFontSize(basePt + 11);
    doc.setTextColor(
      resume.templateId === 'modern' || resume.templateId === 'technical'
        ? primaryRgb[0]
        : textRgb[0],
      resume.templateId === 'modern' || resume.templateId === 'technical'
        ? primaryRgb[1]
        : textRgb[1],
      resume.templateId === 'modern' || resume.templateId === 'technical'
        ? primaryRgb[2]
        : textRgb[2]
    );
    const fullName = resume.personal.fullName || 'Your Name';
    doc.text(fullName, isCentered ? pageWidth / 2 : margin, y + 6, {
      align: isCentered ? 'center' : 'left',
    });
    y += 10.5;

    if (resume.personal.headline) {
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt + 1);
      doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
      doc.text(
        resume.personal.headline,
        isCentered ? pageWidth / 2 : margin,
        y + 1,
        { align: isCentered ? 'center' : 'left' }
      );
      y += 5.5;
    }

    const contactParts = [
      resume.personal.email,
      resume.personal.phone,
      resume.personal.location,
      resume.personal.linkedin,
      resume.personal.github,
      resume.personal.website,
      resume.personal.portfolio,
    ].filter(Boolean);
    if (contactParts.length > 0) {
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt - 1.1);
      doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
      const contactLine = contactParts.join('  ·  ');
      const wrapped = doc.splitTextToSize(contactLine, contentWidth) as string[];
      for (const ln of wrapped) {
        doc.text(ln, isCentered ? pageWidth / 2 : margin, y + 1, {
          align: isCentered ? 'center' : 'left',
        });
        y += 4;
      }
    }
    if (resume.templateId === 'corporate' || resume.templateId === 'graduate') {
      doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.setLineWidth(0.5);
      doc.line(margin, y + 1, pageWidth - margin, y + 1);
      y += 4;
    } else {
      y += 2;
    }
  }

  // ---------- Body Sections in User Order ----------
  const visibleSections = resume.sectionOrder.filter(
    (s) => !resume.hiddenSections.includes(s)
  );

  for (const key of visibleSections) {
    if (key === 'summary' && resume.summary.trim()) {
      drawSectionTitle(SECTION_LABELS.summary);
      writeWrapped(resume.summary.trim(), margin, contentWidth, basePt);
    } else if (key === 'experience' && resume.experiences.length > 0) {
      drawSectionTitle(SECTION_LABELS.experience);
      for (const exp of resume.experiences) {
        ensureSpace(14);
        doc.setFont(font, 'bold');
        doc.setFontSize(basePt + 0.3);
        doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
        const titleLine = [exp.role, exp.company].filter(Boolean).join(' — ');
        doc.text(titleLine, margin, y);
        const dateRange = [exp.startDate, exp.current ? 'Present' : exp.endDate]
          .filter(Boolean)
          .join(' – ');
        if (dateRange) {
          doc.setFont(font, 'normal');
          doc.setFontSize(basePt - 0.8);
          doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
          doc.text(dateRange, pageWidth - margin, y, { align: 'right' });
        }
        y += lineMm * 0.95;
        if (exp.location) {
          doc.setFont(font, 'italic');
          doc.setFontSize(basePt - 0.8);
          doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
          doc.text(exp.location, margin, y);
          y += lineMm * 0.85;
        }
        for (const bullet of exp.bullets) {
          if (!bullet.trim()) continue;
          writeWrapped(`•  ${bullet.trim()}`, margin + 2, contentWidth - 2, basePt - 0.2);
        }
        y += 2.6;
      }
    } else if (key === 'education' && resume.education.length > 0) {
      drawSectionTitle(SECTION_LABELS.education);
      for (const ed of resume.education) {
        ensureSpace(12);
        doc.setFont(font, 'bold');
        doc.setFontSize(basePt + 0.2);
        doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
        const degLine = [ed.degree, ed.field].filter(Boolean).join(' in ');
        doc.text(ed.institution || degLine, margin, y);
        const dateRange = [ed.startDate, ed.endDate].filter(Boolean).join(' – ');
        if (dateRange) {
          doc.setFont(font, 'normal');
          doc.setFontSize(basePt - 0.8);
          doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
          doc.text(dateRange, pageWidth - margin, y, { align: 'right' });
        }
        y += lineMm * 0.92;
        const sub = [ed.institution ? degLine : '', ed.gpa ? `GPA: ${ed.gpa}` : '', ed.location]
          .filter(Boolean)
          .join('  ·  ');
        if (sub) {
          writeWrapped(sub, margin, contentWidth, basePt - 0.6, 'italic', mutedRgb);
        }
        if (ed.details.trim()) {
          writeWrapped(ed.details.trim(), margin, contentWidth, basePt - 0.4);
        }
        y += 2.2;
      }
    } else if (key === 'skills' && resume.skills.length > 0) {
      drawSectionTitle(SECTION_LABELS.skills);
      const grouped = new Map<string, string[]>();
      for (const s of resume.skills) {
        if (!s.name.trim()) continue;
        const cat = s.category.trim() || 'Core';
        const arr = grouped.get(cat) || [];
        arr.push(s.name.trim());
        grouped.set(cat, arr);
      }
      for (const [cat, items] of grouped.entries()) {
        const line = grouped.size > 1 ? `${cat}: ${items.join(', ')}` : items.join(' · ');
        writeWrapped(line, margin, contentWidth, basePt - 0.2);
      }
    } else if (key === 'projects' && resume.projects.length > 0) {
      drawSectionTitle(SECTION_LABELS.projects);
      for (const p of resume.projects) {
        ensureSpace(12);
        doc.setFont(font, 'bold');
        doc.setFontSize(basePt + 0.1);
        doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
        const head = [p.name, p.technologies ? `(${p.technologies})` : ''].filter(Boolean).join(' ');
        doc.text(head, margin, y);
        if (p.url) {
          doc.setFont(font, 'normal');
          doc.setFontSize(basePt - 1);
          doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
          doc.text(p.url, pageWidth - margin, y, { align: 'right' });
        }
        y += lineMm * 0.9;
        for (const bullet of p.bullets) {
          if (!bullet.trim()) continue;
          writeWrapped(`•  ${bullet.trim()}`, margin + 2, contentWidth - 2, basePt - 0.2);
        }
        y += 2;
      }
    } else if (key === 'certifications' && resume.certifications.length > 0) {
      drawSectionTitle(SECTION_LABELS.certifications);
      for (const c of resume.certifications) {
        const line = [c.name, c.issuer, c.date, c.credentialId ? `ID: ${c.credentialId}` : '']
          .filter(Boolean)
          .join('  ·  ');
        writeWrapped(line, margin, contentWidth, basePt - 0.2);
      }
    } else if (key === 'awards' && resume.awards.length > 0) {
      drawSectionTitle(SECTION_LABELS.awards);
      for (const a of resume.awards) {
        const line = [a.title, a.issuer, a.date].filter(Boolean).join(' — ');
        writeWrapped(line, margin, contentWidth, basePt - 0.1, 'bold');
        if (a.description.trim()) {
          writeWrapped(a.description.trim(), margin, contentWidth, basePt - 0.3);
        }
        y += 1.2;
      }
    } else if (key === 'languages' && resume.languages.length > 0) {
      drawSectionTitle(SECTION_LABELS.languages);
      const line = resume.languages
        .filter((l) => l.language.trim())
        .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
        .join('  ·  ');
      writeWrapped(line, margin, contentWidth, basePt - 0.1);
    } else if (key === 'volunteer' && resume.volunteer.length > 0) {
      drawSectionTitle(SECTION_LABELS.volunteer);
      for (const v of resume.volunteer) {
        ensureSpace(10);
        doc.setFont(font, 'bold');
        doc.setFontSize(basePt);
        doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
        doc.text([v.role, v.organization].filter(Boolean).join(' — '), margin, y);
        const dt = [v.startDate, v.endDate].filter(Boolean).join(' – ');
        if (dt) {
          doc.setFont(font, 'normal');
          doc.setFontSize(basePt - 0.8);
          doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
          doc.text(dt, pageWidth - margin, y, { align: 'right' });
        }
        y += lineMm * 0.9;
        if (v.description.trim()) {
          writeWrapped(v.description.trim(), margin, contentWidth, basePt - 0.2);
        }
        y += 1.8;
      }
    } else if (key.startsWith('custom:')) {
      const id = key.slice(7);
      const section = resume.customSections.find((cs) => cs.id === id);
      if (section && section.items.length > 0) {
        drawSectionTitle(section.title || 'Additional');
        for (const item of section.items) {
          const head = [item.heading, item.subheading].filter(Boolean).join(' — ');
          if (head) writeWrapped(head, margin, contentWidth, basePt - 0.1, 'bold');
          if (item.date) writeWrapped(item.date, margin, contentWidth, basePt - 0.8, 'italic', mutedRgb);
          if (item.description.trim()) writeWrapped(item.description.trim(), margin, contentWidth, basePt - 0.2);
          y += 1.5;
        }
      }
    }
  }

  doc.save(safeFilename(resume.title || resume.personal.fullName, 'pdf'));
}

function getDocxFontFamily(fontName: string): string {
  const lower = (fontName || '').toLowerCase();
  if (lower.includes('serif') || lower.includes('lora') || lower.includes('playfair')) {
    return 'Georgia';
  }
  if (lower.includes('mono') || lower.includes('code')) {
    return 'Consolas';
  }
  return 'Calibri';
}

function cleanHex(hex: string | undefined, fallback: string): string {
  if (hex && /^#[0-9a-fA-F]{6}$/.test(hex)) return hex.slice(1).toUpperCase();
  return fallback;
}

function docxHasSectionContent(resume: ResumeDocument, key: string): boolean {
  if (key === 'summary') return resume.summary.trim().length > 0;
  if (key === 'experience') return resume.experiences.length > 0;
  if (key === 'education') return resume.education.length > 0;
  if (key === 'skills') return resume.skills.length > 0;
  if (key === 'projects') return resume.projects.length > 0;
  if (key === 'certifications') return resume.certifications.length > 0;
  if (key === 'awards') return resume.awards.length > 0;
  if (key === 'languages') return resume.languages.some((l) => l.language.trim());
  if (key === 'volunteer') return resume.volunteer.length > 0;
  if (key.startsWith('custom:')) {
    const cs = resume.customSections.find((c) => c.id === key.slice(7));
    return Boolean(cs && cs.items.length > 0);
  }
  return false;
}

function getDocxSectionTitle(resume: ResumeDocument, key: string): string {
  if (key.startsWith('custom:')) {
    const cs = resume.customSections.find((c) => c.id === key.slice(7));
    return cs?.title || 'Additional Section';
  }
  return SECTION_LABELS[key] || key;
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } as const;
const NO_TABLE_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
} as const;

/**
 * Generates an editable, ATS-friendly Microsoft Word (.docx) document directly in the browser
 * matching the live ResumePreview template, typography, colors, margins, page size, and section order.
 */
export async function exportResumeToDocx(resume: ResumeDocument): Promise<void> {
  const { style, templateId } = resume;
  const useSidebarLayout = templateId === 'modern' || style.layoutMode === 'sidebar';
  const isLetter = style.pageSize === 'letter';
  const pageWidthMm = isLetter ? 215.9 : 210;
  const pageHeightMm = isLetter ? 279.4 : 297;
  const marginMm = Math.min(28, Math.max(8, style.marginMm || 16));

  const pageWidthTwip = convertMillimetersToTwip(pageWidthMm);
  const pageHeightTwip = convertMillimetersToTwip(pageHeightMm);
  const marginTwip = convertMillimetersToTwip(marginMm);
  const contentWidthTwip = Math.max(3600, pageWidthTwip - marginTwip * 2);

  const primaryHex = cleanHex(style.primaryColor, '1E3A8A');
  const textHex = cleanHex(style.textColor, '1E293B');
  const mutedHex = '475569';
  const ruleHex = 'CBD5E1';
  const hairlineHex = 'E2E8F0';
  const sidebarBgHex = 'F8FAFC';

  const bodyFont = getDocxFontFamily(style.fontFamily);
  const monoFont = 'Consolas';
  const basePt = Math.min(13, Math.max(8, style.fontSize || 10));
  const hp = (pt: number) => Math.max(12, Math.round(pt * 2));
  const lineSpacing = Math.round(Math.min(2, Math.max(1.1, style.lineHeight || 1.45)) * 240);
  const sectionGapTwip = Math.round(Math.min(28, Math.max(6, style.sectionSpacing || 16)) * 14);

  const contactItems = [
    resume.personal.email,
    resume.personal.phone,
    resume.personal.location,
    resume.personal.linkedin,
    resume.personal.github,
    resume.personal.website,
    resume.personal.portfolio,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  const visibleSections = resume.sectionOrder.filter(
    (s) => !resume.hiddenSections.includes(s) && docxHasSectionContent(resume, s)
  );

  const makeEntryTitleRow = (
    leftRuns: TextRun[],
    rightText: string,
    tabPosTwip: number,
    options?: {
      spaceBefore?: number;
      spaceAfter?: number;
      rightColor?: string;
      rightSizePt?: number;
      rightFont?: string;
    }
  ): Paragraph => {
    const runs = [...leftRuns];
    if (rightText.trim()) {
      runs.push(
        new TextRun({
          text: `\t${rightText.trim()}`,
          font: options?.rightFont || (templateId === 'technical' ? monoFont : bodyFont),
          size: hp(options?.rightSizePt ?? basePt * 0.88),
          color: options?.rightColor || mutedHex,
        })
      );
    }
    return new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: tabPosTwip }],
      spacing: {
        before: options?.spaceBefore ?? 80,
        after: options?.spaceAfter ?? 25,
        line: lineSpacing,
      },
      children: runs,
    });
  };

  const makeSectionHeading = (title: string, compact = false, overrideBefore?: number): Paragraph => {
    const upper =
      templateId !== 'minimalist' && templateId !== 'graduate';
    const text = upper ? title.toUpperCase() : title;
    const bottomBorder =
      templateId === 'executive'
        ? { color: primaryHex, space: 3, style: BorderStyle.SINGLE, size: 12 }
        : templateId === 'corporate' || templateId === 'graduate'
        ? { color: ruleHex, space: 3, style: BorderStyle.SINGLE, size: 6 }
        : templateId === 'technical'
        ? { color: hairlineHex, space: 2, style: BorderStyle.SINGLE, size: 4 }
        : undefined;

    return new Paragraph({
      heading: HeadingLevel.HEADING_2,
      border: bottomBorder ? { bottom: bottomBorder } : undefined,
      spacing: {
        before: overrideBefore ?? Math.round(sectionGapTwip * (compact ? 0.7 : 0.9)),
        after: compact ? 60 : 80,
        line: lineSpacing,
      },
      keepNext: true,
      children: [
        new TextRun({
          text,
          font: bodyFont,
          bold: true,
          size: hp(basePt * (compact ? 0.8 : templateId === 'corporate' || templateId === 'graduate' ? 0.9 : 0.85)),
          color: primaryHex,
          characterSpacing: upper ? 16 : 2,
        }),
      ],
    });
  };

  const makeSectionBody = (
    key: string,
    tabPosTwip: number,
    compact = false
  ): Paragraph[] => {
    const out: Paragraph[] = [];
    const entryGap = compact ? 55 : 85;
    const bulletSizePt = basePt * (compact ? 0.92 : 0.96);

    if (key === 'summary') {
      const lines = resume.summary.trim().split(/\n+/);
      lines.forEach((ln, idx) => {
        out.push(
          new Paragraph({
            spacing: { after: idx === lines.length - 1 ? 40 : 60, line: lineSpacing },
            children: [
              new TextRun({
                text: ln,
                font: bodyFont,
                size: hp(basePt),
                color: textHex,
              }),
            ],
          })
        );
      });
      return out;
    }

    if (key === 'experience') {
      resume.experiences.forEach((exp, idx) => {
        const dates = [exp.startDate, exp.current ? 'Present' : exp.endDate]
          .filter(Boolean)
          .join(' – ');
        const metaRight = [dates, exp.location].filter(Boolean).join(' · ');
        const leftRuns: TextRun[] = [
          new TextRun({
            text: exp.role || 'Role Title',
            font: bodyFont,
            bold: true,
            size: hp(basePt),
            color: textHex,
          }),
        ];
        if (exp.company) {
          leftRuns.push(
            new TextRun({
              text: templateId === 'technical' ? ` @ ${exp.company}` : ` · ${exp.company}`,
              font: bodyFont,
              size: hp(basePt),
              color: mutedHex,
            })
          );
        }
        out.push(
          makeEntryTitleRow(leftRuns, metaRight, tabPosTwip, {
            spaceBefore: idx === 0 ? 10 : entryGap,
            spaceAfter: 25,
          })
        );
        for (const b of exp.bullets) {
          if (!b.trim()) continue;
          out.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 28, line: lineSpacing },
              children: [
                new TextRun({
                  text: b.trim(),
                  font: bodyFont,
                  size: hp(bulletSizePt),
                  color: textHex,
                }),
              ],
            })
          );
        }
      });
      return out;
    }

    if (key === 'education') {
      resume.education.forEach((ed, idx) => {
        const degree = [ed.degree, ed.field].filter(Boolean).join(' in ');
        const dates = [ed.startDate, ed.endDate].filter(Boolean).join(' – ');
        if (compact) {
          out.push(
            new Paragraph({
              spacing: { before: idx === 0 ? 10 : 65, after: 15, line: lineSpacing },
              children: [
                new TextRun({
                  text: ed.institution || 'Institution',
                  font: bodyFont,
                  bold: true,
                  size: hp(basePt * 0.96),
                  color: textHex,
                }),
              ],
            })
          );
          if (dates) {
            out.push(
              new Paragraph({
                spacing: { after: 15, line: lineSpacing },
                children: [
                  new TextRun({
                    text: dates,
                    font: bodyFont,
                    size: hp(basePt * 0.85),
                    color: mutedHex,
                  }),
                ],
              })
            );
          }
        } else {
          out.push(
            makeEntryTitleRow(
              [
                new TextRun({
                  text: ed.institution || 'Institution',
                  font: bodyFont,
                  bold: true,
                  size: hp(basePt),
                  color: textHex,
                }),
              ],
              dates,
              tabPosTwip,
              { spaceBefore: idx === 0 ? 10 : entryGap, spaceAfter: 18 }
            )
          );
        }
        const sub = [degree, ed.gpa ? `GPA: ${ed.gpa}` : '', ed.location]
          .filter(Boolean)
          .join(' · ');
        if (sub) {
          out.push(
            new Paragraph({
              spacing: { after: ed.details.trim() ? 20 : 30, line: lineSpacing },
              children: [
                new TextRun({
                  text: sub,
                  font: bodyFont,
                  size: hp(basePt * 0.92),
                  color: mutedHex,
                }),
              ],
            })
          );
        }
        if (ed.details.trim()) {
          out.push(
            new Paragraph({
              spacing: { after: 30, line: lineSpacing },
              children: [
                new TextRun({
                  text: ed.details.trim(),
                  font: bodyFont,
                  size: hp(basePt * 0.92),
                  color: textHex,
                }),
              ],
            })
          );
        }
      });
      return out;
    }

    if (key === 'skills') {
      const grouped = new Map<string, string[]>();
      for (const s of resume.skills) {
        if (!s.name.trim()) continue;
        const cat = s.category.trim() || 'Core';
        const list = grouped.get(cat) || [];
        list.push(s.name.trim());
        grouped.set(cat, list);
      }
      if (grouped.size > 1) {
        for (const [cat, items] of grouped.entries()) {
          out.push(
            new Paragraph({
              spacing: { after: 35, line: lineSpacing },
              children: [
                new TextRun({
                  text: `${cat}: `,
                  font: bodyFont,
                  bold: true,
                  size: hp(basePt * (compact ? 0.9 : 0.96)),
                  color: primaryHex,
                }),
                new TextRun({
                  text: items.join(', '),
                  font: bodyFont,
                  size: hp(basePt * (compact ? 0.9 : 0.96)),
                  color: textHex,
                }),
              ],
            })
          );
        }
      } else {
        const flat = resume.skills
          .map((s) => s.name.trim())
          .filter(Boolean)
          .join(' · ');
        if (flat) {
          out.push(
            new Paragraph({
              spacing: { after: 30, line: lineSpacing },
              children: [
                new TextRun({
                  text: flat,
                  font: bodyFont,
                  size: hp(basePt * (compact ? 0.92 : 0.96)),
                  color: textHex,
                }),
              ],
            })
          );
        }
      }
      return out;
    }

    if (key === 'projects') {
      resume.projects.forEach((p, idx) => {
        const leftRuns: TextRun[] = [
          new TextRun({
            text: p.name || 'Project',
            font: bodyFont,
            bold: true,
            size: hp(basePt),
            color: textHex,
          }),
        ];
        if (p.technologies) {
          leftRuns.push(
            new TextRun({
              text: ` · ${p.technologies}`,
              font: bodyFont,
              size: hp(basePt * 0.9),
              color: mutedHex,
            })
          );
        }
        out.push(
          makeEntryTitleRow(leftRuns, p.url || '', tabPosTwip, {
            spaceBefore: idx === 0 ? 10 : entryGap,
            spaceAfter: 20,
            rightColor: primaryHex,
            rightSizePt: basePt * 0.85,
            rightFont: bodyFont,
          })
        );
        for (const b of p.bullets) {
          if (!b.trim()) continue;
          out.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 25, line: lineSpacing },
              children: [
                new TextRun({
                  text: b.trim(),
                  font: bodyFont,
                  size: hp(bulletSizePt),
                  color: textHex,
                }),
              ],
            })
          );
        }
      });
      return out;
    }

    if (key === 'certifications') {
      for (const c of resume.certifications) {
        const runs: TextRun[] = [
          new TextRun({
            text: c.name,
            font: bodyFont,
            bold: true,
            size: hp(basePt * (compact ? 0.92 : 0.96)),
            color: textHex,
          }),
        ];
        const meta = [c.issuer, c.date].filter(Boolean).join(' · ');
        if (meta) {
          runs.push(
            new TextRun({
              text: ` · ${meta}`,
              font: bodyFont,
              size: hp(basePt * (compact ? 0.88 : 0.92)),
              color: mutedHex,
            })
          );
        }
        if (c.credentialId) {
          runs.push(
            new TextRun({
              text: ` (${c.credentialId})`,
              font: bodyFont,
              size: hp(basePt * 0.86),
              color: mutedHex,
            })
          );
        }
        out.push(
          new Paragraph({
            spacing: { after: 35, line: lineSpacing },
            children: runs,
          })
        );
      }
      return out;
    }

    if (key === 'awards') {
      for (const a of resume.awards) {
        const runs: TextRun[] = [
          new TextRun({
            text: a.title,
            font: bodyFont,
            bold: true,
            size: hp(basePt * (compact ? 0.92 : 0.96)),
            color: textHex,
          }),
        ];
        const meta = [a.issuer, a.date].filter(Boolean).join(' · ');
        if (meta) {
          runs.push(
            new TextRun({
              text: ` · ${meta}`,
              font: bodyFont,
              size: hp(basePt * (compact ? 0.88 : 0.92)),
              color: mutedHex,
            })
          );
        }
        out.push(
          new Paragraph({
            spacing: { after: a.description ? 15 : 35, line: lineSpacing },
            children: runs,
          })
        );
        if (a.description) {
          out.push(
            new Paragraph({
              spacing: { after: 35, line: lineSpacing },
              children: [
                new TextRun({
                  text: a.description,
                  font: bodyFont,
                  size: hp(basePt * 0.92),
                  color: mutedHex,
                }),
              ],
            })
          );
        }
      }
      return out;
    }

    if (key === 'languages') {
      const text = resume.languages
        .filter((l) => l.language.trim())
        .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
        .join(' · ');
      if (text) {
        out.push(
          new Paragraph({
            spacing: { after: 30, line: lineSpacing },
            children: [
              new TextRun({
                text,
                font: bodyFont,
                size: hp(basePt * (compact ? 0.92 : 0.96)),
                color: textHex,
              }),
            ],
          })
        );
      }
      return out;
    }

    if (key === 'volunteer') {
      resume.volunteer.forEach((v, idx) => {
        const dt = [v.startDate, v.endDate].filter(Boolean).join(' – ');
        const leftRuns: TextRun[] = [
          new TextRun({
            text: v.role,
            font: bodyFont,
            bold: true,
            size: hp(basePt * 0.96),
            color: textHex,
          }),
        ];
        if (v.organization) {
          leftRuns.push(
            new TextRun({
              text: ` · ${v.organization}`,
              font: bodyFont,
              size: hp(basePt * 0.96),
              color: mutedHex,
            })
          );
        }
        out.push(
          makeEntryTitleRow(leftRuns, dt, tabPosTwip, {
            spaceBefore: idx === 0 ? 10 : 65,
            spaceAfter: v.description ? 15 : 30,
          })
        );
        if (v.description) {
          out.push(
            new Paragraph({
              spacing: { after: 35, line: lineSpacing },
              children: [
                new TextRun({
                  text: v.description,
                  font: bodyFont,
                  size: hp(basePt * 0.92),
                  color: textHex,
                }),
              ],
            })
          );
        }
      });
      return out;
    }

    if (key.startsWith('custom:')) {
      const cs = resume.customSections.find((c) => c.id === key.slice(7));
      if (cs) {
        cs.items.forEach((item, idx) => {
          const leftRuns: TextRun[] = [
            new TextRun({
              text: item.heading,
              font: bodyFont,
              bold: true,
              size: hp(basePt * 0.96),
              color: textHex,
            }),
          ];
          if (item.subheading) {
            leftRuns.push(
              new TextRun({
                text: ` · ${item.subheading}`,
                font: bodyFont,
                size: hp(basePt * 0.96),
                color: mutedHex,
              })
            );
          }
          out.push(
            makeEntryTitleRow(leftRuns, item.date || '', tabPosTwip, {
              spaceBefore: idx === 0 ? 10 : 65,
              spaceAfter: item.description ? 15 : 30,
            })
          );
          if (item.description) {
            out.push(
              new Paragraph({
                spacing: { after: 35, line: lineSpacing },
                children: [
                  new TextRun({
                    text: item.description,
                    font: bodyFont,
                    size: hp(basePt * 0.92),
                    color: textHex,
                  }),
                ],
              })
            );
          }
        });
      }
    }

    return out;
  };

  const docChildren: Array<Paragraph | Table> = [];

  // ---------- Template-Specific Document Layouts ----------
  if (templateId === 'executive') {
    const mastheadParagraphs: Paragraph[] = [
      new Paragraph({
        spacing: { after: resume.personal.headline ? 45 : 60, line: lineSpacing },
        children: [
          new TextRun({
            text: resume.personal.fullName || 'Your Name',
            font: bodyFont,
            bold: true,
            size: hp(basePt * 2.1),
            color: 'FFFFFF',
          }),
        ],
      }),
    ];
    if (resume.personal.headline) {
      mastheadParagraphs.push(
        new Paragraph({
          spacing: { after: contactItems.length > 0 ? 95 : 20, line: lineSpacing },
          children: [
            new TextRun({
              text: resume.personal.headline,
              font: bodyFont,
              size: hp(basePt * 1.08),
              color: 'E2E8F0',
            }),
          ],
        })
      );
    }
    if (contactItems.length > 0) {
      mastheadParagraphs.push(
        new Paragraph({
          border: {
            top: { color: '94A3B8', space: 5, style: BorderStyle.SINGLE, size: 4 },
          },
          spacing: { before: 40, after: 0, line: lineSpacing },
          children: [
            new TextRun({
              text: contactItems.join('   ·   '),
              font: bodyFont,
              size: hp(basePt * 0.84),
              color: 'CBD5E1',
            }),
          ],
        })
      );
    }

    docChildren.push(
      new Table({
        width: { size: contentWidthTwip, type: WidthType.DXA },
        columnWidths: [contentWidthTwip],
        layout: TableLayoutType.FIXED,
        borders: NO_TABLE_BORDERS,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: contentWidthTwip, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: primaryHex },
                margins: { top: 260, bottom: 240, left: 300, right: 300 },
                borders: NO_TABLE_BORDERS,
                children: mastheadParagraphs,
              }),
            ],
          }),
        ],
      })
    );

    docChildren.push(new Paragraph({ spacing: { after: 60 }, children: [] }));
    visibleSections.forEach((key) => {
      docChildren.push(makeSectionHeading(getDocxSectionTitle(resume, key)));
      docChildren.push(...makeSectionBody(key, contentWidthTwip));
    });
  } else if (templateId === 'minimalist' && !useSidebarLayout) {
    docChildren.push(
      new Paragraph({
        spacing: { after: 40, line: lineSpacing },
        children: [
          new TextRun({
            text: resume.personal.fullName || 'Your Name',
            font: bodyFont,
            bold: true,
            size: hp(basePt * 1.95),
            color: textHex,
          }),
        ],
      })
    );
    if (resume.personal.headline) {
      docChildren.push(
        new Paragraph({
          spacing: { after: 55, line: lineSpacing },
          children: [
            new TextRun({
              text: resume.personal.headline,
              font: bodyFont,
              size: hp(basePt * 1.02),
              color: mutedHex,
            }),
          ],
        })
      );
    }
    if (contactItems.length > 0) {
      docChildren.push(
        new Paragraph({
          spacing: { after: Math.round(sectionGapTwip * 0.9), line: lineSpacing },
          children: [
            new TextRun({
              text: contactItems.join('  ·  '),
              font: bodyFont,
              size: hp(basePt * 0.84),
              color: mutedHex,
            }),
          ],
        })
      );
    }

    if (visibleSections.length > 0) {
      const leftCol = Math.round(contentWidthTwip * 0.24);
      const rightCol = contentWidthTwip - leftCol;
      const topRule = { style: BorderStyle.SINGLE, size: 4, color: hairlineHex } as const;

      docChildren.push(
        new Table({
          width: { size: contentWidthTwip, type: WidthType.DXA },
          columnWidths: [leftCol, rightCol],
          layout: TableLayoutType.FIXED,
          borders: NO_TABLE_BORDERS,
          rows: visibleSections.map(
            (key) =>
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: leftCol, type: WidthType.DXA },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 140, bottom: 140, left: 0, right: 160 },
                    borders: { top: topRule, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                    children: [
                      new Paragraph({
                        spacing: { after: 0, line: lineSpacing },
                        children: [
                          new TextRun({
                            text: getDocxSectionTitle(resume, key),
                            font: bodyFont,
                            bold: true,
                            size: hp(basePt * 0.88),
                            color: primaryHex,
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: rightCol, type: WidthType.DXA },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 140, bottom: 140, left: 60, right: 0 },
                    borders: { top: topRule, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                    children: makeSectionBody(key, rightCol - 80),
                  }),
                ],
              })
          ),
        })
      );
    }
  } else if (useSidebarLayout) {
    // Split Header (Name left, top 4 contacts right)
    const headerLeftW = Math.round(contentWidthTwip * 0.58);
    const headerRightW = contentWidthTwip - headerLeftW;
    const headerBottom = { style: BorderStyle.SINGLE, size: 16, color: primaryHex } as const;

    const headerLeft: Paragraph[] = [
      new Paragraph({
        spacing: { after: 35, line: 260 },
        children: [
          new TextRun({
            text: resume.personal.fullName || 'Your Name',
            font: bodyFont,
            bold: true,
            size: hp(basePt * 2.0),
            color: primaryHex,
          }),
        ],
      }),
    ];
    if (resume.personal.headline) {
      headerLeft.push(
        new Paragraph({
          spacing: { after: 0, line: lineSpacing },
          children: [
            new TextRun({
              text: resume.personal.headline,
              font: bodyFont,
              size: hp(basePt * 1.02),
              color: mutedHex,
            }),
          ],
        })
      );
    }

    const headerRight: Paragraph[] = contactItems.slice(0, 4).map(
      (item) =>
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { after: 18, line: 240 },
          children: [
            new TextRun({
              text: item,
              font: bodyFont,
              size: hp(basePt * 0.82),
              color: mutedHex,
            }),
          ],
        })
    );
    if (headerRight.length === 0) headerRight.push(new Paragraph({ children: [] }));

    docChildren.push(
      new Table({
        width: { size: contentWidthTwip, type: WidthType.DXA },
        columnWidths: [headerLeftW, headerRightW],
        layout: TableLayoutType.FIXED,
        borders: NO_TABLE_BORDERS,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: headerLeftW, type: WidthType.DXA },
                verticalAlign: VerticalAlign.BOTTOM,
                margins: { top: 0, bottom: 130, left: 0, right: 120 },
                borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: headerBottom },
                children: headerLeft,
              }),
              new TableCell({
                width: { size: headerRightW, type: WidthType.DXA },
                verticalAlign: VerticalAlign.BOTTOM,
                margins: { top: 0, bottom: 130, left: 120, right: 0 },
                borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: headerBottom },
                children: headerRight,
              }),
            ],
          }),
        ],
      })
    );

    docChildren.push(new Paragraph({ spacing: { after: 120 }, children: [] }));

    const sideKeys = new Set(['skills', 'education', 'certifications', 'awards', 'languages']);
    const mainList = visibleSections.filter((k) => !sideKeys.has(k));
    const sideList = visibleSections.filter((k) => sideKeys.has(k));

    if (sideList.length > 0) {
      const mainW = Math.round(contentWidthTwip * 0.66);
      const gapW = Math.round(contentWidthTwip * 0.03);
      const sideW = contentWidthTwip - mainW - gapW;
      const sideBorder = { style: BorderStyle.SINGLE, size: 4, color: hairlineHex } as const;

      const mainContent: Paragraph[] = [];
      mainList.forEach((key, idx) => {
        mainContent.push(
          makeSectionHeading(getDocxSectionTitle(resume, key), false, idx === 0 ? 0 : undefined)
        );
        mainContent.push(...makeSectionBody(key, mainW - 80));
      });
      if (mainContent.length === 0) mainContent.push(new Paragraph({ children: [] }));

      const sideContent: Paragraph[] = [];
      const extraContacts = contactItems.slice(4);
      if (extraContacts.length > 0) {
        sideContent.push(makeSectionHeading('Links', true, 0));
        extraContacts.forEach((c) => {
          sideContent.push(
            new Paragraph({
              spacing: { after: 22, line: lineSpacing },
              children: [
                new TextRun({
                  text: c,
                  font: bodyFont,
                  size: hp(basePt * 0.84),
                  color: mutedHex,
                }),
              ],
            })
          );
        });
      }
      sideList.forEach((key, idx) => {
        const isFirst = idx === 0 && extraContacts.length === 0;
        sideContent.push(
          makeSectionHeading(getDocxSectionTitle(resume, key), true, isFirst ? 0 : undefined)
        );
        sideContent.push(...makeSectionBody(key, sideW - 240, true));
      });

      docChildren.push(
        new Table({
          width: { size: contentWidthTwip, type: WidthType.DXA },
          columnWidths: [mainW, gapW, sideW],
          layout: TableLayoutType.FIXED,
          borders: NO_TABLE_BORDERS,
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: mainW, type: WidthType.DXA },
                  verticalAlign: VerticalAlign.TOP,
                  margins: { top: 40, bottom: 40, left: 0, right: 60 },
                  borders: NO_TABLE_BORDERS,
                  children: mainContent,
                }),
                new TableCell({
                  width: { size: gapW, type: WidthType.DXA },
                  borders: NO_TABLE_BORDERS,
                  children: [new Paragraph({ children: [] })],
                }),
                new TableCell({
                  width: { size: sideW, type: WidthType.DXA },
                  verticalAlign: VerticalAlign.TOP,
                  shading: { type: ShadingType.CLEAR, color: 'auto', fill: sidebarBgHex },
                  margins: { top: 140, bottom: 140, left: 150, right: 150 },
                  borders: {
                    top: sideBorder,
                    bottom: sideBorder,
                    left: sideBorder,
                    right: sideBorder,
                  },
                  children: sideContent,
                }),
              ],
            }),
          ],
        })
      );
    } else {
      mainList.forEach((key) => {
        docChildren.push(makeSectionHeading(getDocxSectionTitle(resume, key)));
        docChildren.push(...makeSectionBody(key, contentWidthTwip));
      });
    }
  } else if (templateId === 'corporate') {
    docChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40, line: lineSpacing },
        children: [
          new TextRun({
            text: resume.personal.fullName || 'Your Name',
            font: bodyFont,
            bold: true,
            size: hp(basePt * 2.05),
            color: primaryHex,
          }),
        ],
      })
    );
    if (resume.personal.headline) {
      docChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 55, line: lineSpacing },
          children: [
            new TextRun({
              text: resume.personal.headline,
              font: bodyFont,
              size: hp(basePt * 1.02),
              color: mutedHex,
            }),
          ],
        })
      );
    }
    docChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        border: {
          bottom: { color: primaryHex, space: 6, style: BorderStyle.SINGLE, size: 16 },
        },
        spacing: { after: Math.round(sectionGapTwip * 0.5), line: lineSpacing },
        children: [
          new TextRun({
            text: contactItems.join('  ·  '),
            font: bodyFont,
            size: hp(basePt * 0.84),
            color: mutedHex,
          }),
        ],
      })
    );

    visibleSections.forEach((key) => {
      docChildren.push(makeSectionHeading(getDocxSectionTitle(resume, key)));
      docChildren.push(...makeSectionBody(key, contentWidthTwip));
    });
  } else if (templateId === 'technical') {
    docChildren.push(
      makeEntryTitleRow(
        [
          new TextRun({
            text: resume.personal.fullName || 'Your Name',
            font: bodyFont,
            bold: true,
            size: hp(basePt * 1.85),
            color: textHex,
          }),
        ],
        resume.personal.headline || '',
        contentWidthTwip,
        {
          spaceBefore: 0,
          spaceAfter: 35,
          rightColor: primaryHex,
          rightSizePt: basePt * 0.96,
          rightFont: bodyFont,
        }
      )
    );
    docChildren.push(
      new Paragraph({
        border: {
          bottom: { color: primaryHex, space: 5, style: BorderStyle.SINGLE, size: 12 },
        },
        spacing: { after: Math.round(sectionGapTwip * 0.4), line: lineSpacing },
        children: [
          new TextRun({
            text: contactItems.join('   '),
            font: monoFont,
            size: hp(basePt * 0.78),
            color: mutedHex,
          }),
        ],
      })
    );

    visibleSections.forEach((key) => {
      docChildren.push(makeSectionHeading(getDocxSectionTitle(resume, key), true));
      docChildren.push(...makeSectionBody(key, contentWidthTwip, true));
    });
  } else {
    // Graduate / Entry-Level & Single-Column Default
    docChildren.push(
      new Paragraph({
        spacing: { after: 30, line: lineSpacing },
        children: [
          new TextRun({
            text: resume.personal.fullName || 'Your Name',
            font: bodyFont,
            bold: true,
            size: hp(basePt * 2.0),
            color: primaryHex,
          }),
        ],
      })
    );
    if (resume.personal.headline) {
      docChildren.push(
        new Paragraph({
          spacing: { after: 45, line: lineSpacing },
          children: [
            new TextRun({
              text: resume.personal.headline,
              font: bodyFont,
              size: hp(basePt * 1.02),
              color: textHex,
            }),
          ],
        })
      );
    }
    docChildren.push(
      new Paragraph({
        border: {
          bottom: { color: primaryHex, space: 6, style: BorderStyle.SINGLE, size: 8 },
        },
        spacing: { after: Math.round(sectionGapTwip * 0.5), line: lineSpacing },
        children: [
          new TextRun({
            text: contactItems.join('  ·  '),
            font: bodyFont,
            size: hp(basePt * 0.85),
            color: mutedHex,
          }),
        ],
      })
    );

    visibleSections.forEach((key) => {
      docChildren.push(makeSectionHeading(getDocxSectionTitle(resume, key)));
      docChildren.push(...makeSectionBody(key, contentWidthTwip));
    });
  }

  const wordDoc = new Document({
    creator: 'Resumint',
    title: resume.title || resume.personal.fullName || 'Resume',
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageWidthTwip,
              height: pageHeightTwip,
            },
            margin: {
              top: marginTwip,
              bottom: marginTwip,
              left: marginTwip,
              right: marginTwip,
            },
          },
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFilename(resume.title || resume.personal.fullName, 'docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerPrintPdf(): void {
  window.print();
}
