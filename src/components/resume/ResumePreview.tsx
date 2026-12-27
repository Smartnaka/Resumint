import type { ReactNode } from 'react';
import type { ResumeDocument } from '../../types/resume';
import { SECTION_LABELS } from '../../lib/resumeUtils';

interface ResumePreviewProps {
  resume: ResumeDocument;
  /** Optional scale multiplier (e.g. 0.35 for thumbnails) */
  scale?: number;
  className?: string;
}

function getContactItems(resume: ResumeDocument): string[] {
  const p = resume.personal;
  return [p.email, p.phone, p.location, p.linkedin, p.github, p.website, p.portfolio]
    .map((v) => v.trim())
    .filter(Boolean);
}

function hasSectionContent(resume: ResumeDocument, key: string): boolean {
  if (key === 'summary') return resume.summary.trim().length > 0;
  if (key === 'experience') return resume.experiences.length > 0;
  if (key === 'education') return resume.education.length > 0;
  if (key === 'skills') return resume.skills.length > 0;
  if (key === 'projects') return resume.projects.length > 0;
  if (key === 'certifications') return resume.certifications.length > 0;
  if (key === 'awards') return resume.awards.length > 0;
  if (key === 'languages') return resume.languages.length > 0;
  if (key === 'volunteer') return resume.volunteer.length > 0;
  if (key.startsWith('custom:')) {
    const cs = resume.customSections.find((c) => c.id === key.slice(7));
    return Boolean(cs && cs.items.length > 0);
  }
  return false;
}

function getSectionTitle(resume: ResumeDocument, key: string): string {
  if (key.startsWith('custom:')) {
    const cs = resume.customSections.find((c) => c.id === key.slice(7));
    return cs?.title || 'Additional Section';
  }
  return SECTION_LABELS[key] || key;
}

export function ResumePreview({ resume, scale, className = '' }: ResumePreviewProps) {
  const { style, templateId } = resume;
  const pageWidthMm = style.pageSize === 'letter' ? 215.9 : 210;
  const pageMinHeightMm = style.pageSize === 'letter' ? 279.4 : 297;
  const primary = style.primaryColor || '#1E3A8A';
  const textColor = style.textColor || '#1E293B';
  const muted = '#475569';
  const marginMm = Math.min(28, Math.max(8, style.marginMm || 16));
  const sectionGapPx = Math.min(28, Math.max(6, style.sectionSpacing || 16));

  const visibleSections = resume.sectionOrder.filter(
    (k) => !resume.hiddenSections.includes(k) && hasSectionContent(resume, k)
  );

  const contactItems = getContactItems(resume);

  const renderSectionBody = (key: string, compact = false): ReactNode => {
    if (key === 'summary') {
      return (
        <p style={{ margin: 0, whiteSpace: 'pre-line', color: textColor }}>
          {resume.summary}
        </p>
      );
    }

    if (key === 'experience') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: `${compact ? 7 : 10}px` }}>
          {resume.experiences.map((exp) => {
            const dates = [exp.startDate, exp.current ? 'Present' : exp.endDate]
              .filter(Boolean)
              .join(' – ');
            return (
              <div key={exp.id} className="resume-entry-block">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ fontWeight: 700, color: textColor }}>
                    {exp.role || 'Role Title'}
                    {exp.company && (
                      <span style={{ fontWeight: 500, color: muted }}>
                        {templateId === 'technical' ? ` @ ${exp.company}` : ` · ${exp.company}`}
                      </span>
                    )}
                  </div>
                  {(dates || exp.location) && (
                    <div
                      style={{
                        fontSize: '0.88em',
                        color: muted,
                        whiteSpace: 'nowrap',
                        fontFamily:
                          templateId === 'technical'
                            ? '"JetBrains Mono", monospace'
                            : 'inherit',
                      }}
                    >
                      {[dates, exp.location].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                {exp.bullets.filter((b) => b.trim()).length > 0 && (
                  <ul style={{ marginTop: '4px', marginBottom: 0 }}>
                    {exp.bullets
                      .filter((b) => b.trim())
                      .map((b, i) => (
                        <li key={i} style={{ color: textColor }}>
                          {b}
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (key === 'education') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: `${compact ? 6 : 8}px` }}>
          {resume.education.map((ed) => {
            const degree = [ed.degree, ed.field].filter(Boolean).join(' in ');
            const dates = [ed.startDate, ed.endDate].filter(Boolean).join(' – ');
            return (
              <div key={ed.id} className="resume-entry-block">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ fontWeight: 700, color: textColor }}>
                    {ed.institution || 'Institution'}
                  </div>
                  {dates && (
                    <div style={{ fontSize: '0.88em', color: muted, whiteSpace: 'nowrap' }}>
                      {dates}
                    </div>
                  )}
                </div>
                {(degree || ed.gpa || ed.location) && (
                  <div style={{ fontSize: '0.92em', color: muted }}>
                    {[degree, ed.gpa ? `GPA: ${ed.gpa}` : '', ed.location]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
                {ed.details.trim() && (
                  <div style={{ fontSize: '0.92em', marginTop: '2px', color: textColor }}>
                    {ed.details}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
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
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {Array.from(grouped.entries()).map(([cat, items]) => (
              <div key={cat} style={{ color: textColor }}>
                <span style={{ fontWeight: 600, color: primary }}>{cat}: </span>
                <span>{items.join(', ')}</span>
              </div>
            ))}
          </div>
        );
      }
      return (
        <div style={{ color: textColor }}>
          {resume.skills
            .map((s) => s.name.trim())
            .filter(Boolean)
            .join(' · ')}
        </div>
      );
    }

    if (key === 'projects') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: `${compact ? 6 : 8}px` }}>
          {resume.projects.map((p) => (
            <div key={p.id} className="resume-entry-block">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontWeight: 700, color: textColor }}>
                  {p.name || 'Project'}
                  {p.technologies && (
                    <span style={{ fontWeight: 400, fontSize: '0.9em', color: muted }}>
                      {' '}
                      · {p.technologies}
                    </span>
                  )}
                </div>
                {p.url && (
                  <div style={{ fontSize: '0.85em', color: primary }}>{p.url}</div>
                )}
              </div>
              {p.bullets.filter((b) => b.trim()).length > 0 && (
                <ul style={{ marginTop: '3px', marginBottom: 0 }}>
                  {p.bullets
                    .filter((b) => b.trim())
                    .map((b, i) => (
                      <li key={i} style={{ color: textColor }}>
                        {b}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (key === 'certifications') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {resume.certifications.map((c) => (
            <div key={c.id} className="resume-entry-block" style={{ color: textColor }}>
              <span style={{ fontWeight: 600 }}>{c.name}</span>
              {(c.issuer || c.date) && (
                <span style={{ color: muted }}>
                  {' '}
                  · {[c.issuer, c.date].filter(Boolean).join(' · ')}
                </span>
              )}
              {c.credentialId && (
                <span style={{ fontSize: '0.86em', color: muted }}> ({c.credentialId})</span>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (key === 'awards') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          {resume.awards.map((a) => (
            <div key={a.id} className="resume-entry-block">
              <div style={{ fontWeight: 600, color: textColor }}>
                {a.title}
                {(a.issuer || a.date) && (
                  <span style={{ fontWeight: 400, color: muted }}>
                    {' '}
                    · {[a.issuer, a.date].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
              {a.description && (
                <div style={{ fontSize: '0.92em', color: muted }}>{a.description}</div>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (key === 'languages') {
      return (
        <div style={{ color: textColor }}>
          {resume.languages
            .filter((l) => l.language.trim())
            .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
            .join(' · ')}
        </div>
      );
    }

    if (key === 'volunteer') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {resume.volunteer.map((v) => {
            const dt = [v.startDate, v.endDate].filter(Boolean).join(' – ');
            return (
              <div key={v.id} className="resume-entry-block">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ fontWeight: 600, color: textColor }}>
                    {v.role}
                    {v.organization && (
                      <span style={{ fontWeight: 400, color: muted }}> · {v.organization}</span>
                    )}
                  </div>
                  {dt && <span style={{ fontSize: '0.88em', color: muted }}>{dt}</span>}
                </div>
                {v.description && (
                  <div style={{ fontSize: '0.92em', color: textColor, marginTop: '2px' }}>
                    {v.description}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (key.startsWith('custom:')) {
      const cs = resume.customSections.find((c) => c.id === key.slice(7));
      if (!cs) return null;
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {cs.items.map((item) => (
            <div key={item.id} className="resume-entry-block">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <div style={{ fontWeight: 600, color: textColor }}>
                  {item.heading}
                  {item.subheading && (
                    <span style={{ fontWeight: 400, color: muted }}> · {item.subheading}</span>
                  )}
                </div>
                {item.date && (
                  <span style={{ fontSize: '0.88em', color: muted }}>{item.date}</span>
                )}
              </div>
              {item.description && (
                <div style={{ fontSize: '0.92em', color: textColor, marginTop: '2px' }}>
                  {item.description}
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    return null;
  };

  // ---------- Template-Specific Structural Layouts ----------
  const renderContent = () => {
    const useSidebarLayout =
      templateId === 'modern' || style.layoutMode === 'sidebar';

    // 1. EXECUTIVE: Commanding dark masthead banner + single-column refined flow
    if (templateId === 'executive') {
      return (
        <>
          <div
            style={{
              backgroundColor: primary,
              color: '#FFFFFF',
              padding: `${marginMm * 0.9}mm ${marginMm}mm ${marginMm * 0.8}mm`,
            }}
          >
            <div
              style={{
                fontSize: '2.15em',
                fontWeight: 700,
                letterSpacing: '-0.02em',
                lineHeight: 1.15,
              }}
            >
              {resume.personal.fullName || 'Your Name'}
            </div>
            {resume.personal.headline && (
              <div style={{ fontSize: '1.08em', opacity: 0.9, marginTop: '4px' }}>
                {resume.personal.headline}
              </div>
            )}
            {contactItems.length > 0 && (
              <div
                style={{
                  fontSize: '0.84em',
                  opacity: 0.82,
                  marginTop: '10px',
                  paddingTop: '10px',
                  borderTop: '1px solid rgba(255,255,255,0.22)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px 12px',
                }}
              >
                {contactItems.map((item, idx) => (
                  <span key={idx}>{item}</span>
                ))}
              </div>
            )}
          </div>
          <div style={{ padding: `${marginMm * 0.8}mm ${marginMm}mm ${marginMm}mm` }}>
            {visibleSections.map((key) => (
              <section key={key} style={{ marginBottom: `${sectionGapPx}px` }}>
                <h2
                  className="resume-section-heading"
                  style={{
                    fontSize: '0.85em',
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: primary,
                    borderBottom: `1.5px solid ${primary}`,
                    paddingBottom: '4px',
                    marginBottom: '8px',
                  }}
                >
                  {getSectionTitle(resume, key)}
                </h2>
                {renderSectionBody(key)}
              </section>
            ))}
          </div>
        </>
      );
    }

    // 2. MINIMALIST: Swiss split left-rail section labels + airy right content
    if (templateId === 'minimalist' && style.layoutMode !== 'sidebar') {
      return (
        <div style={{ padding: `${marginMm}mm` }}>
          <header style={{ marginBottom: `${sectionGapPx * 1.4}px` }}>
            <div
              style={{
                fontSize: '1.95em',
                fontWeight: 600,
                letterSpacing: '-0.025em',
                color: textColor,
                lineHeight: 1.12,
              }}
            >
              {resume.personal.fullName || 'Your Name'}
            </div>
            {resume.personal.headline && (
              <div style={{ fontSize: '1.02em', color: muted, marginTop: '3px' }}>
                {resume.personal.headline}
              </div>
            )}
            {contactItems.length > 0 && (
              <div
                style={{
                  fontSize: '0.84em',
                  color: muted,
                  marginTop: '8px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '4px 10px',
                }}
              >
                {contactItems.map((item, i) => (
                  <span key={i}>
                    {i > 0 && <span style={{ marginRight: '10px', opacity: 0.45 }}>·</span>}
                    {item}
                  </span>
                ))}
              </div>
            )}
          </header>

          {visibleSections.map((key) => (
            <section
              key={key}
              style={{
                display: 'grid',
                gridTemplateColumns: '24% 1fr',
                gap: '16px',
                paddingTop: `${sectionGapPx * 0.7}px`,
                paddingBottom: `${sectionGapPx * 0.7}px`,
                borderTop: '1px solid #E2E8F0',
              }}
            >
              <h2
                className="resume-section-heading"
                style={{
                  fontSize: '0.88em',
                  fontWeight: 600,
                  color: primary,
                  margin: 0,
                  lineHeight: 1.4,
                }}
              >
                {getSectionTitle(resume, key)}
              </h2>
              <div>{renderSectionBody(key)}</div>
            </section>
          ))}
        </div>
      );
    }

    // 3. CLASSIC CORPORATE: Centered serif header + horizontal rule elegance
    if (templateId === 'corporate' && style.layoutMode !== 'sidebar') {
      return (
        <div style={{ padding: `${marginMm}mm` }}>
          <header
            style={{
              textAlign: 'center',
              borderBottom: `2px solid ${primary}`,
              paddingBottom: '12px',
              marginBottom: `${sectionGapPx}px`,
            }}
          >
            <div
              style={{
                fontSize: '2.05em',
                fontWeight: 700,
                color: primary,
                letterSpacing: '0.01em',
                lineHeight: 1.15,
              }}
            >
              {resume.personal.fullName || 'Your Name'}
            </div>
            {resume.personal.headline && (
              <div style={{ fontSize: '1.02em', color: muted, marginTop: '3px' }}>
                {resume.personal.headline}
              </div>
            )}
            {contactItems.length > 0 && (
              <div
                style={{
                  fontSize: '0.84em',
                  color: muted,
                  marginTop: '7px',
                }}
              >
                {contactItems.join('  ·  ')}
              </div>
            )}
          </header>

          {visibleSections.map((key) => (
            <section key={key} style={{ marginBottom: `${sectionGapPx}px` }}>
              <h2
                className="resume-section-heading"
                style={{
                  fontSize: '0.9em',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: primary,
                  borderBottom: '1px solid #CBD5E1',
                  paddingBottom: '3px',
                  marginBottom: '8px',
                }}
              >
                {getSectionTitle(resume, key)}
              </h2>
              {renderSectionBody(key)}
            </section>
          ))}
        </div>
      );
    }

    // 4. MODERN PROFESSIONAL (or any template set to sidebar mode): Asymmetric two-column
    if (useSidebarLayout) {
      const sideKeys = new Set(['skills', 'education', 'certifications', 'awards', 'languages']);
      const mainList = visibleSections.filter((k) => !sideKeys.has(k));
      const sideList = visibleSections.filter((k) => sideKeys.has(k));

      return (
        <div style={{ padding: `${marginMm}mm` }}>
          <header
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '16px',
              paddingBottom: '12px',
              borderBottom: `2px solid ${primary}`,
              marginBottom: `${sectionGapPx}px`,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div
                style={{
                  fontSize: '2.05em',
                  fontWeight: 700,
                  color: primary,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.12,
                }}
              >
                {resume.personal.fullName || 'Your Name'}
              </div>
              {resume.personal.headline && (
                <div style={{ fontSize: '1.02em', color: muted, marginTop: '3px' }}>
                  {resume.personal.headline}
                </div>
              )}
            </div>
            {contactItems.length > 0 && (
              <div
                style={{
                  fontSize: '0.82em',
                  color: muted,
                  textAlign: 'right',
                  lineHeight: 1.45,
                }}
              >
                {contactItems.slice(0, 4).map((c, idx) => (
                  <div key={idx}>{c}</div>
                ))}
              </div>
            )}
          </header>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: sideList.length > 0 ? '1fr 31%' : '1fr',
              gap: '20px',
              alignItems: 'start',
            }}
          >
            <div>
              {mainList.map((key) => (
                <section key={key} style={{ marginBottom: `${sectionGapPx}px` }}>
                  <h2
                    className="resume-section-heading"
                    style={{
                      fontSize: '0.86em',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      color: primary,
                      marginBottom: '6px',
                    }}
                  >
                    {getSectionTitle(resume, key)}
                  </h2>
                  {renderSectionBody(key)}
                </section>
              ))}
            </div>
            {sideList.length > 0 && (
              <aside
                style={{
                  backgroundColor: '#F8FAFC',
                  padding: '12px',
                  borderRadius: '4px',
                  border: '1px solid #E2E8F0',
                }}
              >
                {contactItems.slice(4).length > 0 && (
                  <div style={{ marginBottom: `${sectionGapPx * 0.85}px` }}>
                    <h2
                      className="resume-section-heading"
                      style={{
                        fontSize: '0.8em',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        color: primary,
                        marginBottom: '5px',
                      }}
                    >
                      Links
                    </h2>
                    <div style={{ fontSize: '0.84em', color: muted, wordBreak: 'break-word' }}>
                      {contactItems.slice(4).map((c, i) => (
                        <div key={i}>{c}</div>
                      ))}
                    </div>
                  </div>
                )}
                {sideList.map((key) => (
                  <section key={key} style={{ marginBottom: `${sectionGapPx * 0.85}px` }}>
                    <h2
                      className="resume-section-heading"
                      style={{
                        fontSize: '0.8em',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        color: primary,
                        marginBottom: '5px',
                      }}
                    >
                      {getSectionTitle(resume, key)}
                    </h2>
                    {renderSectionBody(key, true)}
                  </section>
                ))}
              </aside>
            )}
          </div>
        </div>
      );
    }

    // 5. TECHNICAL / DEVELOPER: Compact, crisp monospace metadata bar
    if (templateId === 'technical') {
      return (
        <div style={{ padding: `${marginMm}mm` }}>
          <header
            style={{
              marginBottom: `${sectionGapPx * 0.85}px`,
              paddingBottom: '9px',
              borderBottom: `1.5px solid ${primary}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ fontSize: '1.85em', fontWeight: 700, color: textColor, letterSpacing: '-0.02em' }}>
                {resume.personal.fullName || 'Your Name'}
              </div>
              {resume.personal.headline && (
                <div style={{ fontSize: '0.96em', fontWeight: 600, color: primary }}>
                  {resume.personal.headline}
                </div>
              )}
            </div>
            {contactItems.length > 0 && (
              <div
                style={{
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: '0.78em',
                  color: muted,
                  marginTop: '5px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '4px 10px',
                }}
              >
                {contactItems.map((c, idx) => (
                  <span key={idx}>{c}</span>
                ))}
              </div>
            )}
          </header>

          {visibleSections.map((key) => (
            <section key={key} style={{ marginBottom: `${sectionGapPx * 0.85}px` }}>
              <h2
                className="resume-section-heading"
                style={{
                  fontSize: '0.8em',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  color: primary,
                  marginBottom: '5px',
                  borderBottom: '1px solid #E2E8F0',
                  paddingBottom: '2px',
                }}
              >
                {getSectionTitle(resume, key)}
              </h2>
              {renderSectionBody(key, true)}
            </section>
          ))}
        </div>
      );
    }

    // 6. GRADUATE / ENTRY-LEVEL: Clean academic accent rule & education-forward clarity
    return (
      <div style={{ padding: `${marginMm}mm` }}>
        <header
          style={{
            marginBottom: `${sectionGapPx}px`,
            paddingBottom: '10px',
            borderBottom: `1px solid ${primary}`,
          }}
        >
          <div style={{ fontSize: '2em', fontWeight: 700, color: primary, lineHeight: 1.15 }}>
            {resume.personal.fullName || 'Your Name'}
          </div>
          {resume.personal.headline && (
            <div style={{ fontSize: '1.02em', color: textColor, fontWeight: 500, marginTop: '2px' }}>
              {resume.personal.headline}
            </div>
          )}
          {contactItems.length > 0 && (
            <div style={{ fontSize: '0.85em', color: muted, marginTop: '6px' }}>
              {contactItems.join('  ·  ')}
            </div>
          )}
        </header>

        {visibleSections.map((key) => (
          <section key={key} style={{ marginBottom: `${sectionGapPx}px` }}>
            <h2
              className="resume-section-heading"
              style={{
                fontSize: '0.9em',
                fontWeight: 700,
                color: primary,
                letterSpacing: '0.02em',
                borderBottom: '1px solid #CBD5E1',
                paddingBottom: '3px',
                marginBottom: '8px',
              }}
            >
              {getSectionTitle(resume, key)}
            </h2>
            {renderSectionBody(key)}
          </section>
        ))}
      </div>
    );
  };

  const sheetStyle = {
    width: `${pageWidthMm}mm`,
    minHeight: `${pageMinHeightMm}mm`,
    fontFamily: `"${style.fontFamily}", system-ui, sans-serif`,
    fontSize: `${style.fontSize}pt`,
    lineHeight: style.lineHeight,
    color: textColor,
    transform: scale ? `scale(${scale})` : undefined,
    transformOrigin: scale ? 'top left' : undefined,
  };

  if (scale) {
    return (
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          width: `calc(${pageWidthMm}mm * ${scale})`,
          height: `calc(${pageMinHeightMm}mm * ${scale})`,
        }}
      >
        <div className="resume-page-sheet" style={sheetStyle}>
          {renderContent()}
        </div>
      </div>
    );
  }

  return (
    <div className={`resume-page-sheet ${className}`} style={sheetStyle}>
      {renderContent()}
    </div>
  );
}
