import { jsPDF } from 'jspdf';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  BorderStyle,
  AlignmentType,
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

/**
 * Generates an ATS-friendly Microsoft Word (.docx) document directly in the browser.
 */
export async function exportResumeToDocx(resume: ResumeDocument): Promise<void> {
  const accentHex = resume.style.primaryColor.replace('#', '') || '1E3A8A';
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      alignment: resume.templateId === 'corporate' ? AlignmentType.CENTER : AlignmentType.LEFT,
      children: [
        new TextRun({
          text: resume.personal.fullName || 'Your Name',
          bold: true,
          size: 36,
          color: accentHex,
        }),
      ],
      spacing: { after: 60 },
    })
  );

  if (resume.personal.headline) {
    children.push(
      new Paragraph({
        alignment: resume.templateId === 'corporate' ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [
          new TextRun({ text: resume.personal.headline, size: 22, color: '475569' }),
        ],
        spacing: { after: 60 },
      })
    );
  }

  const contacts = [
    resume.personal.email,
    resume.personal.phone,
    resume.personal.location,
    resume.personal.linkedin,
    resume.personal.github,
    resume.personal.website,
  ].filter(Boolean);
  if (contacts.length > 0) {
    children.push(
      new Paragraph({
        alignment: resume.templateId === 'corporate' ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [new TextRun({ text: contacts.join('  |  '), size: 18, color: '64748B' })],
        spacing: { after: 180 },
      })
    );
  }

  const addHeading = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        border: {
          bottom: { color: accentHex, space: 2, style: BorderStyle.SINGLE, size: 6 },
        },
        children: [
          new TextRun({ text: title.toUpperCase(), bold: true, size: 20, color: accentHex }),
        ],
        spacing: { before: 220, after: 100 },
      })
    );
  };

  const visible = resume.sectionOrder.filter((s) => !resume.hiddenSections.includes(s));

  for (const key of visible) {
    if (key === 'summary' && resume.summary.trim()) {
      addHeading(SECTION_LABELS.summary);
      children.push(
        new Paragraph({
          children: [new TextRun({ text: resume.summary.trim(), size: 20 })],
          spacing: { after: 100 },
        })
      );
    } else if (key === 'experience' && resume.experiences.length > 0) {
      addHeading(SECTION_LABELS.experience);
      for (const exp of resume.experiences) {
        const dt = [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ');
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${exp.role} — ${exp.company}`, bold: true, size: 20 }),
              new TextRun({ text: dt ? `   (${dt})` : '', color: '64748B', size: 18 }),
            ],
            spacing: { before: 100, after: 40 },
          })
        );
        if (exp.location) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: exp.location, italics: true, color: '64748B', size: 18 })],
              spacing: { after: 40 },
            })
          );
        }
        for (const b of exp.bullets) {
          if (!b.trim()) continue;
          children.push(
            new Paragraph({
              text: b.trim(),
              bullet: { level: 0 },
              spacing: { after: 40 },
            })
          );
        }
      }
    } else if (key === 'education' && resume.education.length > 0) {
      addHeading(SECTION_LABELS.education);
      for (const ed of resume.education) {
        const dt = [ed.startDate, ed.endDate].filter(Boolean).join(' – ');
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: ed.institution, bold: true, size: 20 }),
              new TextRun({ text: dt ? `   (${dt})` : '', color: '64748B', size: 18 }),
            ],
            spacing: { before: 80, after: 30 },
          })
        );
        const sub = [`${ed.degree} ${ed.field}`.trim(), ed.gpa ? `GPA: ${ed.gpa}` : '', ed.location]
          .filter(Boolean)
          .join(' | ');
        if (sub) {
          children.push(new Paragraph({ children: [new TextRun({ text: sub, size: 19, color: '475569' })] }));
        }
        if (ed.details.trim()) {
          children.push(new Paragraph({ children: [new TextRun({ text: ed.details.trim(), size: 19 })] }));
        }
      }
    } else if (key === 'skills' && resume.skills.length > 0) {
      addHeading(SECTION_LABELS.skills);
      children.push(
        new Paragraph({
          children: [new TextRun({ text: resume.skills.map((s) => s.name).filter(Boolean).join(', '), size: 20 })],
        })
      );
    } else if (key === 'projects' && resume.projects.length > 0) {
      addHeading(SECTION_LABELS.projects);
      for (const p of resume.projects) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: p.name, bold: true, size: 20 }),
              new TextRun({ text: p.technologies ? ` (${p.technologies})` : '', color: '64748B', size: 18 }),
            ],
            spacing: { before: 80, after: 40 },
          })
        );
        for (const b of p.bullets) {
          if (!b.trim()) continue;
          children.push(new Paragraph({ text: b.trim(), bullet: { level: 0 }, spacing: { after: 30 } }));
        }
      }
    } else if (key === 'certifications' && resume.certifications.length > 0) {
      addHeading(SECTION_LABELS.certifications);
      for (const c of resume.certifications) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: [c.name, c.issuer, c.date].filter(Boolean).join(' — '), size: 20 }),
            ],
          })
        );
      }
    } else if (key === 'awards' && resume.awards.length > 0) {
      addHeading(SECTION_LABELS.awards);
      for (const a of resume.awards) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${a.title}${a.issuer ? ` — ${a.issuer}` : ''}`, bold: true, size: 20 }),
              new TextRun({ text: a.description ? `: ${a.description}` : '', size: 19 }),
            ],
          })
        );
      }
    } else if (key === 'languages' && resume.languages.length > 0) {
      addHeading(SECTION_LABELS.languages);
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: resume.languages.map((l) => `${l.language} (${l.proficiency})`).join(', '),
              size: 20,
            }),
          ],
        })
      );
    } else if (key === 'volunteer' && resume.volunteer.length > 0) {
      addHeading(SECTION_LABELS.volunteer);
      for (const v of resume.volunteer) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${v.role} — ${v.organization}`, bold: true, size: 20 }),
            ],
          })
        );
        if (v.description.trim()) {
          children.push(new Paragraph({ children: [new TextRun({ text: v.description.trim(), size: 19 })] }));
        }
      }
    } else if (key.startsWith('custom:')) {
      const section = resume.customSections.find((cs) => cs.id === key.slice(7));
      if (section && section.items.length > 0) {
        addHeading(section.title || 'Additional');
        for (const item of section.items) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({ text: [item.heading, item.subheading].filter(Boolean).join(' — '), bold: true, size: 20 }),
              ],
            })
          );
          if (item.description.trim()) {
            children.push(new Paragraph({ children: [new TextRun({ text: item.description.trim(), size: 19 })] }));
          }
        }
      }
    }
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children,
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
