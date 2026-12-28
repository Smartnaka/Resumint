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

function getContactList(resume: ResumeDocument): string[] {
  const p = resume.personal;
  return [p.email, p.phone, p.location, p.linkedin, p.github, p.website, p.portfolio]
    .map((v) => (v || '').trim())
    .filter(Boolean);
}

function mixRgbWithWhite(rgb: [number, number, number], amount: number): [number, number, number] {
  return [
    Math.round(rgb[0] + (255 - rgb[0]) * amount),
    Math.round(rgb[1] + (255 - rgb[1]) * amount),
    Math.round(rgb[2] + (255 - rgb[2]) * amount),
  ];
}

function hasPdfSectionContent(resume: ResumeDocument, key: string): boolean {
  if (key === 'summary') return resume.summary.trim().length > 0;
  if (key === 'experience') return resume.experiences.length > 0;
  if (key === 'education') return resume.education.length > 0;
  if (key === 'skills') return resume.skills.some((s) => s.name.trim());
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

function getPdfSectionTitle(resume: ResumeDocument, key: string): string {
  if (key.startsWith('custom:')) {
    const cs = resume.customSections.find((c) => c.id === key.slice(7));
    return cs?.title || 'Additional Section';
  }
  return SECTION_LABELS[key] || key;
}

/**
 * Generates a real, selectable-text, multi-page ATS-friendly PDF
 * faithfully matching all 6 ResumePreview templates, typography, colors,
 * margins, page size, and section order.
 */
export function exportResumeToPdf(resume: ResumeDocument): void {
  const { templateId, style } = resume;
  const useSidebarLayout = templateId === 'modern' || style.layoutMode === 'sidebar';
  const format = style.pageSize === 'letter' ? 'letter' : 'a4';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = Math.min(28, Math.max(8, style.marginMm || 16));
  const contentWidth = pageWidth - margin * 2;
  const primaryRgb = hexToRgb(style.primaryColor || '#1E3A8A');
  const textRgb = hexToRgb(style.textColor || '#1E293B');
  const mutedRgb: [number, number, number] = [71, 85, 105];
  const ruleRgb: [number, number, number] = [203, 213, 225];
  const lightRuleRgb: [number, number, number] = [226, 232, 240];
  const sidebarFillRgb: [number, number, number] = [248, 250, 252];
  const font = getPdfFontFamily(style.fontFamily || 'DM Sans');
  const basePt = Math.min(12.5, Math.max(8.2, style.fontSize || 10));
  const lineFactor = Math.min(1.85, Math.max(1.18, style.lineHeight || 1.45));
  const ptToMm = 0.352778;
  const stepMm = (pt: number, factor = lineFactor) => pt * ptToMm * factor;
  const baseLineMm = stepMm(basePt);
  const sectionGapMm = Math.min(10, Math.max(3.2, (style.sectionSpacing || 16) * 0.28));

  const contacts = getContactList(resume);
  const visibleSections = resume.sectionOrder.filter(
    (s) => !resume.hiddenSections.includes(s) && hasPdfSectionContent(resume, s)
  );

  let y = margin;

  const ensureSpace = (neededMm: number, dryRun = false) => {
    if (dryRun) return;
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
    fontStyle: 'normal' | 'bold' | 'italic' = 'normal',
    color: [number, number, number] = textRgb,
    fontOverride?: 'helvetica' | 'times' | 'courier',
    factorOverride?: number,
    dryRun = false,
    onPageBreak?: () => void
  ) => {
    const clean = text.trim();
    if (!clean) return;
    const f = fontOverride || font;
    doc.setFont(f, fontStyle);
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(clean, Math.max(8, maxW)) as string[];
    const step = stepMm(fontSize, factorOverride ?? lineFactor);
    for (const line of lines) {
      if (!dryRun && y + step > pageHeight - margin) {
        if (onPageBreak) {
          onPageBreak();
        } else {
          doc.addPage();
          y = margin;
        }
      }
      if (!dryRun) {
        doc.setFont(f, fontStyle);
        doc.setFontSize(fontSize);
        doc.setTextColor(color[0], color[1], color[2]);
        doc.text(line, x, y);
      }
      y += step;
    }
  };

  const writeTitleWithRightMeta = (
    leftText: string,
    rightText: string,
    x: number,
    maxW: number,
    leftPt: number,
    rightPt: number,
    leftStyle: 'bold' | 'normal',
    rightFont: 'helvetica' | 'times' | 'courier',
    leftColor: [number, number, number],
    mutedSubText?: string,
    dryRun = false,
    onPageBreak?: () => void
  ) => {
    let rightW = 0;
    if (rightText) {
      doc.setFont(rightFont, 'normal');
      doc.setFontSize(rightPt);
      rightW = doc.getTextWidth(rightText) + 3;
    }
    const maxLeftW = rightText && maxW > 72 ? Math.max(22, maxW - rightW) : maxW;
    const combinedLeft = mutedSubText ? `${leftText}${mutedSubText}` : leftText;
    doc.setFont(font, leftStyle);
    doc.setFontSize(leftPt);
    const leftLines = doc.splitTextToSize(combinedLeft, maxLeftW) as string[];
    const step = stepMm(leftPt, Math.min(1.38, lineFactor));

    if (!dryRun && y + step > pageHeight - margin) {
      if (onPageBreak) onPageBreak();
      else {
        doc.addPage();
        y = margin;
      }
    }

    if (!dryRun) {
      const firstLine = leftLines[0] || '';
      if (mutedSubText && firstLine.startsWith(leftText) && leftText.length > 0) {
        doc.setFont(font, leftStyle);
        doc.setFontSize(leftPt);
        doc.setTextColor(leftColor[0], leftColor[1], leftColor[2]);
        doc.text(leftText, x, y);
        const leftW = doc.getTextWidth(leftText);
        const rem = firstLine.slice(leftText.length);
        doc.setFont(font, 'normal');
        doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
        doc.text(rem, x + leftW, y);
      } else {
        doc.setFont(font, leftStyle);
        doc.setFontSize(leftPt);
        doc.setTextColor(leftColor[0], leftColor[1], leftColor[2]);
        doc.text(firstLine, x, y);
      }
      if (rightText && maxW > 72) {
        doc.setFont(rightFont, 'normal');
        doc.setFontSize(rightPt);
        doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
        doc.text(rightText, x + maxW, y, { align: 'right' });
      }
    }
    y += step;

    for (let i = 1; i < leftLines.length; i++) {
      if (!dryRun && y + step > pageHeight - margin) {
        if (onPageBreak) onPageBreak();
        else {
          doc.addPage();
          y = margin;
        }
      }
      if (!dryRun) {
        doc.setFont(font, 'normal');
        doc.setFontSize(leftPt);
        doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
        doc.text(leftLines[i], x, y);
      }
      y += step;
    }

    if (rightText && maxW <= 72) {
      writeWrapped(rightText, x, maxW, rightPt, 'normal', mutedRgb, rightFont, 1.3, dryRun, onPageBreak);
    }
  };

  const renderSectionBodyAt = (
    key: string,
    x: number,
    colW: number,
    compact = false,
    dryRun = false,
    onPageBreak?: () => void
  ) => {
    const bodyPt = compact ? basePt - 0.55 : basePt;
    const subPt = compact ? basePt - 0.95 : basePt - 0.65;
    const metaPt = compact ? basePt - 1.3 : basePt - 1.0;
    const entryGap = compact ? 2.2 : 3.2;
    const dateFont: 'helvetica' | 'times' | 'courier' = templateId === 'technical' ? 'courier' : font;

    if (key === 'summary') {
      writeWrapped(resume.summary.trim(), x, colW, bodyPt, 'normal', textRgb, font, lineFactor, dryRun, onPageBreak);
      return;
    }

    if (key === 'experience') {
      resume.experiences.forEach((exp, idx) => {
        if (idx > 0) y += entryGap;
        if (!dryRun && y + 10 > pageHeight - margin) {
          if (onPageBreak) onPageBreak();
          else {
            doc.addPage();
            y = margin;
          }
        }
        const dates = [exp.startDate, exp.current ? 'Present' : exp.endDate]
          .filter(Boolean)
          .join(' – ');
        const rightMeta = [dates, exp.location].filter(Boolean).join(' · ');
        const companyPart = exp.company
          ? templateId === 'technical'
            ? ` @ ${exp.company}`
            : ` · ${exp.company}`
          : '';
        writeTitleWithRightMeta(
          exp.role || 'Role Title',
          rightMeta,
          x,
          colW,
          bodyPt + 0.15,
          metaPt,
          'bold',
          dateFont,
          textRgb,
          companyPart,
          dryRun,
          onPageBreak
        );
        const bullets = exp.bullets.filter((b) => b.trim());
        if (bullets.length > 0) {
          y += 0.5;
          for (const b of bullets) {
            if (!dryRun && y + stepMm(bodyPt) > pageHeight - margin) {
              if (onPageBreak) onPageBreak();
              else {
                doc.addPage();
                y = margin;
              }
            }
            if (!dryRun) {
              doc.setFont(font, 'normal');
              doc.setFontSize(bodyPt);
              doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
              doc.text('•', x + 1.0, y);
            }
            writeWrapped(
              b.trim(),
              x + 3.4,
              colW - 3.4,
              bodyPt,
              'normal',
              textRgb,
              font,
              lineFactor,
              dryRun,
              onPageBreak
            );
          }
        }
      });
      return;
    }

    if (key === 'education') {
      resume.education.forEach((ed, idx) => {
        if (idx > 0) y += entryGap * 0.85;
        if (!dryRun && y + 8 > pageHeight - margin) {
          if (onPageBreak) onPageBreak();
          else {
            doc.addPage();
            y = margin;
          }
        }
        const dates = [ed.startDate, ed.endDate].filter(Boolean).join(' – ');
        writeTitleWithRightMeta(
          ed.institution || 'Institution',
          dates,
          x,
          colW,
          bodyPt + 0.05,
          metaPt,
          'bold',
          font,
          textRgb,
          undefined,
          dryRun,
          onPageBreak
        );
        const degLine = [ed.degree, ed.field].filter(Boolean).join(' in ');
        const sub = [degLine, ed.gpa ? `GPA: ${ed.gpa}` : '', ed.location]
          .filter(Boolean)
          .join(' · ');
        if (sub) {
          writeWrapped(sub, x, colW, subPt, 'normal', mutedRgb, font, 1.35, dryRun, onPageBreak);
        }
        if (ed.details.trim()) {
          y += 0.3;
          writeWrapped(ed.details.trim(), x, colW, subPt, 'normal', textRgb, font, lineFactor, dryRun, onPageBreak);
        }
      });
      return;
    }

    if (key === 'skills') {
      const grouped = new Map<string, string[]>();
      for (const s of resume.skills) {
        if (!s.name.trim()) continue;
        const cat = s.category.trim() || 'Core';
        const arr = grouped.get(cat) || [];
        arr.push(s.name.trim());
        grouped.set(cat, arr);
      }
      if (grouped.size > 1) {
        for (const [cat, items] of grouped.entries()) {
          const label = `${cat}: `;
          const val = items.join(', ');
          const step = stepMm(bodyPt, 1.35);
          doc.setFont(font, 'bold');
          doc.setFontSize(bodyPt);
          const labelW = doc.getTextWidth(label);
          const allLines = doc.splitTextToSize(`${label}${val}`, colW) as string[];
          allLines.forEach((ln, i) => {
            if (!dryRun && y + step > pageHeight - margin) {
              if (onPageBreak) onPageBreak();
              else {
                doc.addPage();
                y = margin;
              }
            }
            if (!dryRun) {
              if (i === 0 && ln.startsWith(label)) {
                doc.setFont(font, 'bold');
                doc.setFontSize(bodyPt);
                doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
                doc.text(label, x, y);
                doc.setFont(font, 'normal');
                doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
                doc.text(ln.slice(label.length), x + labelW, y);
              } else {
                doc.setFont(font, 'normal');
                doc.setFontSize(bodyPt);
                doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
                doc.text(ln, x, y);
              }
            }
            y += step;
          });
          y += 0.6;
        }
      } else {
        const flat = resume.skills.map((s) => s.name.trim()).filter(Boolean).join(' · ');
        writeWrapped(flat, x, colW, bodyPt, 'normal', textRgb, font, lineFactor, dryRun, onPageBreak);
      }
      return;
    }

    if (key === 'projects') {
      resume.projects.forEach((p, idx) => {
        if (idx > 0) y += entryGap * 0.85;
        if (!dryRun && y + 9 > pageHeight - margin) {
          if (onPageBreak) onPageBreak();
          else {
            doc.addPage();
            y = margin;
          }
        }
        const techPart = p.technologies ? ` · ${p.technologies}` : '';
        writeTitleWithRightMeta(
          p.name || 'Project',
          p.url || '',
          x,
          colW,
          bodyPt + 0.05,
          metaPt,
          'bold',
          font,
          textRgb,
          techPart,
          dryRun,
          onPageBreak
        );
        for (const b of p.bullets) {
          if (!b.trim()) continue;
          if (!dryRun && y + stepMm(bodyPt) > pageHeight - margin) {
            if (onPageBreak) onPageBreak();
            else {
              doc.addPage();
              y = margin;
            }
          }
          if (!dryRun) {
            doc.setFont(font, 'normal');
            doc.setFontSize(bodyPt);
            doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
            doc.text('•', x + 1.0, y);
          }
          writeWrapped(
            b.trim(),
            x + 3.4,
            colW - 3.4,
            bodyPt,
            'normal',
            textRgb,
            font,
            lineFactor,
            dryRun,
            onPageBreak
          );
        }
      });
      return;
    }

    if (key === 'certifications') {
      resume.certifications.forEach((c) => {
        const rest = [c.issuer, c.date].filter(Boolean).join(' · ');
        const full = `${c.name}${rest ? ` · ${rest}` : ''}${c.credentialId ? ` (${c.credentialId})` : ''}`;
        writeTitleWithRightMeta(
          c.name,
          '',
          x,
          colW,
          bodyPt,
          metaPt,
          'bold',
          font,
          textRgb,
          full.slice(c.name.length),
          dryRun,
          onPageBreak
        );
        y += 0.5;
      });
      return;
    }

    if (key === 'awards') {
      resume.awards.forEach((a, idx) => {
        if (idx > 0) y += 1.4;
        const rest = [a.issuer, a.date].filter(Boolean).join(' · ');
        writeTitleWithRightMeta(
          a.title,
          '',
          x,
          colW,
          bodyPt,
          metaPt,
          'bold',
          font,
          textRgb,
          rest ? ` · ${rest}` : '',
          dryRun,
          onPageBreak
        );
        if (a.description.trim()) {
          writeWrapped(a.description.trim(), x, colW, subPt, 'normal', mutedRgb, font, 1.35, dryRun, onPageBreak);
        }
      });
      return;
    }

    if (key === 'languages') {
      const line = resume.languages
        .filter((l) => l.language.trim())
        .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
        .join(' · ');
      writeWrapped(line, x, colW, bodyPt, 'normal', textRgb, font, lineFactor, dryRun, onPageBreak);
      return;
    }

    if (key === 'volunteer') {
      resume.volunteer.forEach((v, idx) => {
        if (idx > 0) y += entryGap * 0.75;
        const dt = [v.startDate, v.endDate].filter(Boolean).join(' – ');
        writeTitleWithRightMeta(
          v.role,
          dt,
          x,
          colW,
          bodyPt,
          metaPt,
          'bold',
          font,
          textRgb,
          v.organization ? ` · ${v.organization}` : '',
          dryRun,
          onPageBreak
        );
        if (v.description.trim()) {
          writeWrapped(v.description.trim(), x, colW, subPt, 'normal', textRgb, font, lineFactor, dryRun, onPageBreak);
        }
      });
      return;
    }

    if (key.startsWith('custom:')) {
      const section = resume.customSections.find((cs) => cs.id === key.slice(7));
      if (!section) return;
      section.items.forEach((item, idx) => {
        if (idx > 0) y += entryGap * 0.75;
        writeTitleWithRightMeta(
          item.heading,
          item.date || '',
          x,
          colW,
          bodyPt,
          metaPt,
          'bold',
          font,
          textRgb,
          item.subheading ? ` · ${item.subheading}` : '',
          dryRun,
          onPageBreak
        );
        if (item.description.trim()) {
          writeWrapped(item.description.trim(), x, colW, subPt, 'normal', textRgb, font, lineFactor, dryRun, onPageBreak);
        }
      });
    }
  };

  // ---------- Template-Specific Structural Rendering ----------

  // 1. EXECUTIVE: Commanding colored masthead banner + uppercase primary-ruled sections
  if (templateId === 'executive') {
    const contactStr = contacts.join('   ·   ');
    doc.setFont(font, 'normal');
    doc.setFontSize(basePt - 1.3);
    const contactLines = contactStr ? (doc.splitTextToSize(contactStr, contentWidth) as string[]) : [];
    const namePt = basePt * 2.05;
    const headlinePt = basePt * 1.08;
    const topPad = margin * 0.88;
    const bannerBottomPad = margin * 0.72;
    let bannerH = topPad + stepMm(namePt, 1.05);
    if (resume.personal.headline) bannerH += 1.2 + stepMm(headlinePt, 1.15);
    if (contactLines.length > 0) {
      bannerH += 5.5 + contactLines.length * stepMm(basePt - 1.3, 1.28);
    }
    bannerH += bannerBottomPad * 0.65;

    doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.rect(0, 0, pageWidth, bannerH, 'F');

    let by = topPad + namePt * ptToMm * 0.82;
    doc.setFont(font, 'bold');
    doc.setFontSize(namePt);
    doc.setTextColor(255, 255, 255);
    doc.text(resume.personal.fullName || 'Your Name', margin, by);

    if (resume.personal.headline) {
      by += stepMm(headlinePt, 1.2) + 1.2;
      doc.setFont(font, 'normal');
      doc.setFontSize(headlinePt);
      const subRgb = mixRgbWithWhite(primaryRgb, 0.85);
      doc.setTextColor(subRgb[0], subRgb[1], subRgb[2]);
      doc.text(resume.personal.headline, margin, by);
    }

    if (contactLines.length > 0) {
      by += 3.2;
      const divRgb = mixRgbWithWhite(primaryRgb, 0.25);
      doc.setDrawColor(divRgb[0], divRgb[1], divRgb[2]);
      doc.setLineWidth(0.25);
      doc.line(margin, by, pageWidth - margin, by);
      by += 3.8;
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt - 1.3);
      const cRgb = mixRgbWithWhite(primaryRgb, 0.78);
      doc.setTextColor(cRgb[0], cRgb[1], cRgb[2]);
      for (const ln of contactLines) {
        doc.text(ln, margin, by);
        by += stepMm(basePt - 1.3, 1.28);
      }
    }

    y = bannerH + margin * 0.75;
    visibleSections.forEach((key, sIdx) => {
      if (sIdx > 0) y += sectionGapMm;
      ensureSpace(12);
      const title = getPdfSectionTitle(resume, key).toUpperCase();
      doc.setFont(font, 'bold');
      doc.setFontSize(basePt - 1.0);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(title, margin, y);
      y += 1.6;
      doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.setLineWidth(0.45);
      doc.line(margin, y, pageWidth - margin, y);
      y += baseLineMm * 0.92;
      renderSectionBodyAt(key, margin, contentWidth);
    });
  } else if (templateId === 'minimalist' && !useSidebarLayout) {
    // 2. MINIMALIST: Swiss split left-label grid with hairline top rules
    const namePt = basePt * 1.9;
    y = margin + namePt * ptToMm * 0.78;
    doc.setFont(font, 'bold');
    doc.setFontSize(namePt);
    doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
    doc.text(resume.personal.fullName || 'Your Name', margin, y);
    y += 1.6;

    if (resume.personal.headline) {
      y += stepMm(basePt * 1.02, 1.2);
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt * 1.02);
      doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
      doc.text(resume.personal.headline, margin, y);
      y += 1.4;
    }

    if (contacts.length > 0) {
      y += stepMm(basePt - 1.2, 1.35);
      writeWrapped(contacts.join('  ·  '), margin, contentWidth, basePt - 1.2, 'normal', mutedRgb, font, 1.35);
    }
    y += sectionGapMm * 0.9;

    const railW = contentWidth * 0.24;
    const gutter = 5.5;
    const bodyX = margin + railW + gutter;
    const bodyW = contentWidth - railW - gutter;

    for (const key of visibleSections) {
      ensureSpace(12);
      doc.setDrawColor(lightRuleRgb[0], lightRuleRgb[1], lightRuleRgb[2]);
      doc.setLineWidth(0.25);
      doc.line(margin, y, pageWidth - margin, y);
      y += sectionGapMm * 0.75 + 2.0;

      const rowStartY = y;
      const title = getPdfSectionTitle(resume, key);
      doc.setFont(font, 'bold');
      doc.setFontSize(basePt - 0.8);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      const labelLines = doc.splitTextToSize(title, railW - 1) as string[];
      let ly = rowStartY;
      for (const ln of labelLines) {
        doc.text(ln, margin, ly);
        ly += stepMm(basePt - 0.8, 1.32);
      }

      const startPage = doc.getNumberOfPages();
      renderSectionBodyAt(key, bodyX, bodyW);
      if (doc.getNumberOfPages() === startPage) {
        y = Math.max(y, ly);
      }
      y += sectionGapMm * 0.45;
    }
  } else if (useSidebarLayout) {
    // 3. MODERN PROFESSIONAL (or any template set to sidebar mode)
    const sideKeys = new Set(['skills', 'education', 'certifications', 'awards', 'languages']);
    const mainList = visibleSections.filter((k) => !sideKeys.has(k));
    const sideList = visibleSections.filter((k) => sideKeys.has(k));
    const extraLinks = contacts.slice(4);
    const hasSidebar = sideList.length > 0 || extraLinks.length > 0;

    // Split header: left name + headline, right top 4 contacts
    const namePt = basePt * 1.98;
    const leftHeaderW = contacts.length > 0 ? contentWidth * 0.58 : contentWidth;
    const rightHeaderW = contentWidth - leftHeaderW - 4;
    let hyLeft = margin + namePt * ptToMm * 0.78;
    doc.setFont(font, 'bold');
    doc.setFontSize(namePt);
    doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    const nameLines = doc.splitTextToSize(resume.personal.fullName || 'Your Name', leftHeaderW) as string[];
    nameLines.forEach((ln, idx) => {
      doc.text(ln, margin, hyLeft + idx * stepMm(namePt, 1.08));
    });
    hyLeft += (nameLines.length - 1) * stepMm(namePt, 1.08);
    if (resume.personal.headline) {
      hyLeft += stepMm(basePt * 1.02, 1.25) + 0.8;
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt * 1.02);
      doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
      doc.text(resume.personal.headline, margin, hyLeft);
    }

    let hyRight = margin + 3.6;
    const topContacts = contacts.slice(0, 4);
    if (topContacts.length > 0) {
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt - 1.4);
      doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
      const cStep = stepMm(basePt - 1.4, 1.38);
      for (const c of topContacts) {
        const wrapped = doc.splitTextToSize(c, rightHeaderW) as string[];
        for (const ln of wrapped) {
          doc.text(ln, pageWidth - margin, hyRight, { align: 'right' });
          hyRight += cStep;
        }
      }
      hyRight -= cStep;
    }

    const headerBottom = Math.max(hyLeft, hyRight) + 3.8;
    doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.setLineWidth(0.55);
    doc.line(margin, headerBottom, pageWidth - margin, headerBottom);

    const bodyStartY = headerBottom + sectionGapMm * 0.95;
    const gutter = hasSidebar ? 5.5 : 0;
    const sideW = hasSidebar ? contentWidth * 0.31 : 0;
    const mainW = hasSidebar ? contentWidth - sideW - gutter : contentWidth;
    const sideX = margin + mainW + gutter;
    const sidePad = 3.6;

    // Render Main Column starting at bodyStartY on page 1
    y = bodyStartY;
    mainList.forEach((key, idx) => {
      if (idx > 0) y += sectionGapMm * 0.9;
      ensureSpace(11);
      doc.setFont(font, 'bold');
      doc.setFontSize(basePt - 1.0);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(getPdfSectionTitle(resume, key).toUpperCase(), margin, y);
      y += baseLineMm * 0.95;
      renderSectionBodyAt(key, margin, mainW);
    });

    // Render shaded Sidebar on page 1 (and continue onto page 2+ cleanly if needed)
    if (hasSidebar) {
      // Measure required height first using dryRun to draw an exact fitted rounded card
      const savedY = y;
      const savedPageCount = doc.getNumberOfPages();
      y = bodyStartY + sidePad + 2.4;
      if (extraLinks.length > 0) {
        y += stepMm(basePt - 1.4, 1.3);
        for (const c of extraLinks) {
          writeWrapped(c, sideX + sidePad, sideW - sidePad * 2, basePt - 1.3, 'normal', mutedRgb, font, 1.32, true);
        }
        y += sectionGapMm * 0.7;
      }
      sideList.forEach((key, idx) => {
        if (idx > 0) y += sectionGapMm * 0.7;
        y += stepMm(basePt - 1.4, 1.35);
        renderSectionBodyAt(key, sideX + sidePad, sideW - sidePad * 2, true, true);
      });
      const measuredSideH = y - bodyStartY + sidePad;
      const boxH = Math.min(measuredSideH, pageHeight - margin - bodyStartY);

      doc.setPage(1);
      doc.setFillColor(sidebarFillRgb[0], sidebarFillRgb[1], sidebarFillRgb[2]);
      doc.setDrawColor(lightRuleRgb[0], lightRuleRgb[1], lightRuleRgb[2]);
      doc.setLineWidth(0.25);
      doc.roundedRect(sideX, bodyStartY, sideW, Math.max(18, boxH), 1.2, 1.2, 'FD');

      let sidePage = 1;
      const handleSideBreak = () => {
        sidePage += 1;
        if (sidePage <= doc.getNumberOfPages()) {
          doc.setPage(sidePage);
        } else {
          doc.addPage();
        }
        doc.setFillColor(sidebarFillRgb[0], sidebarFillRgb[1], sidebarFillRgb[2]);
        doc.setDrawColor(lightRuleRgb[0], lightRuleRgb[1], lightRuleRgb[2]);
        doc.setLineWidth(0.25);
        doc.roundedRect(sideX, margin, sideW, pageHeight - margin * 2, 1.2, 1.2, 'FD');
        y = margin + sidePad + 2.4;
      };

      y = bodyStartY + sidePad + 2.4;
      if (extraLinks.length > 0) {
        doc.setFont(font, 'bold');
        doc.setFontSize(basePt - 1.4);
        doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        doc.text('LINKS', sideX + sidePad, y);
        y += stepMm(basePt - 1.2, 1.32);
        for (const c of extraLinks) {
          writeWrapped(c, sideX + sidePad, sideW - sidePad * 2, basePt - 1.3, 'normal', mutedRgb, font, 1.32, false, handleSideBreak);
        }
        y += sectionGapMm * 0.7;
      }

      sideList.forEach((key, idx) => {
        if (idx > 0) y += sectionGapMm * 0.7;
        if (y + 10 > pageHeight - margin) {
          handleSideBreak();
        }
        doc.setFont(font, 'bold');
        doc.setFontSize(basePt - 1.4);
        doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        doc.text(getPdfSectionTitle(resume, key).toUpperCase(), sideX + sidePad, y);
        y += stepMm(basePt - 1.2, 1.32);
        renderSectionBodyAt(key, sideX + sidePad, sideW - sidePad * 2, true, false, handleSideBreak);
      });

      doc.setPage(Math.max(savedPageCount, doc.getNumberOfPages()));
      y = savedY;
    }
  } else if (templateId === 'corporate') {
    // 4. CLASSIC CORPORATE: Centered serif header + bold rule + uppercase headings with thin grey rules
    const namePt = basePt * 2.02;
    y = margin + namePt * ptToMm * 0.78;
    doc.setFont(font, 'bold');
    doc.setFontSize(namePt);
    doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.text(resume.personal.fullName || 'Your Name', pageWidth / 2, y, { align: 'center' });
    y += 1.6;

    if (resume.personal.headline) {
      y += stepMm(basePt * 1.02, 1.22);
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt * 1.02);
      doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
      doc.text(resume.personal.headline, pageWidth / 2, y, { align: 'center' });
      y += 1.2;
    }

    if (contacts.length > 0) {
      y += stepMm(basePt - 1.2, 1.3);
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt - 1.2);
      doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
      const lines = doc.splitTextToSize(contacts.join('  ·  '), contentWidth) as string[];
      lines.forEach((ln) => {
        doc.text(ln, pageWidth / 2, y, { align: 'center' });
        y += stepMm(basePt - 1.2, 1.3);
      });
    } else {
      y += 3.0;
    }

    y += 0.6;
    doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.setLineWidth(0.55);
    doc.line(margin, y, pageWidth - margin, y);
    y += sectionGapMm * 0.9;

    visibleSections.forEach((key, idx) => {
      if (idx > 0) y += sectionGapMm;
      ensureSpace(12);
      doc.setFont(font, 'bold');
      doc.setFontSize(basePt - 0.8);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(getPdfSectionTitle(resume, key).toUpperCase(), margin, y);
      y += 1.4;
      doc.setDrawColor(ruleRgb[0], ruleRgb[1], ruleRgb[2]);
      doc.setLineWidth(0.28);
      doc.line(margin, y, pageWidth - margin, y);
      y += baseLineMm * 0.9;
      renderSectionBodyAt(key, margin, contentWidth);
    });
  } else if (templateId === 'technical') {
    // 5. TECHNICAL / DEVELOPER: Compact header, monospace contact bar, crisp compact density
    const namePt = basePt * 1.82;
    y = margin + namePt * ptToMm * 0.78;
    const fullName = resume.personal.fullName || 'Your Name';
    const headline = resume.personal.headline || '';
    doc.setFont(font, 'bold');
    doc.setFontSize(namePt);
    const nameW = doc.getTextWidth(fullName);
    doc.setFont(font, 'bold');
    doc.setFontSize(basePt * 0.96);
    const headW = headline ? doc.getTextWidth(headline) : 0;

    doc.setFont(font, 'bold');
    doc.setFontSize(namePt);
    doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
    doc.text(fullName, margin, y);

    if (headline) {
      doc.setFont(font, 'bold');
      doc.setFontSize(basePt * 0.96);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      if (nameW + headW + 8 <= contentWidth) {
        doc.text(headline, pageWidth - margin, y, { align: 'right' });
      } else {
        y += stepMm(basePt * 0.96, 1.3);
        doc.text(headline, margin, y);
      }
    }

    if (contacts.length > 0) {
      y += stepMm(basePt - 1.5, 1.35) + 0.8;
      writeWrapped(contacts.join('   '), margin, contentWidth, basePt - 1.6, 'normal', mutedRgb, 'courier', 1.32);
    } else {
      y += 2.6;
    }

    y += 0.4;
    doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.setLineWidth(0.45);
    doc.line(margin, y, pageWidth - margin, y);
    y += sectionGapMm * 0.75 + 1.2;

    visibleSections.forEach((key, idx) => {
      if (idx > 0) y += sectionGapMm * 0.78;
      ensureSpace(10);
      doc.setFont(font, 'bold');
      doc.setFontSize(basePt - 1.3);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(getPdfSectionTitle(resume, key).toUpperCase(), margin, y);
      y += 1.2;
      doc.setDrawColor(lightRuleRgb[0], lightRuleRgb[1], lightRuleRgb[2]);
      doc.setLineWidth(0.25);
      doc.line(margin, y, pageWidth - margin, y);
      y += baseLineMm * 0.82;
      renderSectionBodyAt(key, margin, contentWidth, true);
    });
  } else {
    // 6. GRADUATE / ENTRY-LEVEL: Primary-colored name, mixed-case headings with crisp thin rules
    const namePt = basePt * 1.96;
    y = margin + namePt * ptToMm * 0.78;
    doc.setFont(font, 'bold');
    doc.setFontSize(namePt);
    doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.text(resume.personal.fullName || 'Your Name', margin, y);
    y += 1.4;

    if (resume.personal.headline) {
      y += stepMm(basePt * 1.02, 1.2);
      doc.setFont(font, 'normal');
      doc.setFontSize(basePt * 1.02);
      doc.setTextColor(textRgb[0], textRgb[1], textRgb[2]);
      doc.text(resume.personal.headline, margin, y);
      y += 1.2;
    }

    if (contacts.length > 0) {
      y += stepMm(basePt - 1.2, 1.32);
      writeWrapped(contacts.join('  ·  '), margin, contentWidth, basePt - 1.2, 'normal', mutedRgb, font, 1.32);
    } else {
      y += 2.6;
    }

    y += 0.4;
    doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += sectionGapMm * 0.9;

    visibleSections.forEach((key, idx) => {
      if (idx > 0) y += sectionGapMm;
      ensureSpace(11);
      doc.setFont(font, 'bold');
      doc.setFontSize(basePt - 0.6);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(getPdfSectionTitle(resume, key), margin, y);
      y += 1.4;
      doc.setDrawColor(ruleRgb[0], ruleRgb[1], ruleRgb[2]);
      doc.setLineWidth(0.28);
      doc.line(margin, y, pageWidth - margin, y);
      y += baseLineMm * 0.9;
      renderSectionBodyAt(key, margin, contentWidth);
    });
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
