import { useState } from 'react';
import {
  ChevronUp,
  ChevronDown,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import type { ResumeDocument, CustomSection } from '../../types/resume';
import { SECTION_LABELS, createId } from '../../lib/resumeUtils';

interface SectionEditorPanelProps {
  resume: ResumeDocument;
  activeSection: string;
  onSelectSection: (section: string) => void;
  onChange: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onRequestAi: (context: {
    mode: 'summary' | 'experience' | 'skills' | 'project' | 'grammar';
    inputText: string;
    label: string;
    onApply: (editedText: string) => void;
  }) => void;
}

export function SectionEditorPanel({
  resume,
  activeSection,
  onSelectSection,
  onChange,
  onRequestAi,
}: SectionEditorPanelProps) {
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState('Core');
  const [newCustomTitle, setNewCustomTitle] = useState('');

  const moveSection = (key: string, dir: -1 | 1) => {
    onChange((prev) => {
      const idx = prev.sectionOrder.indexOf(key);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.sectionOrder.length) return prev;
      const copy = [...prev.sectionOrder];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return { ...prev, sectionOrder: copy };
    });
  };

  const toggleSectionVisibility = (key: string) => {
    onChange((prev) => {
      const hidden = prev.hiddenSections.includes(key)
        ? prev.hiddenSections.filter((s) => s !== key)
        : [...prev.hiddenSections, key];
      return { ...prev, hiddenSections: hidden };
    });
  };

  const addCustomSection = () => {
    const clean = newCustomTitle.trim();
    if (!clean) return;
    const id = createId('cs');
    const newSec: CustomSection = {
      id,
      title: clean,
      items: [
        {
          id: createId('csi'),
          heading: '',
          subheading: '',
          date: '',
          description: '',
        },
      ],
    };
    onChange((prev) => ({
      ...prev,
      customSections: [...prev.customSections, newSec],
      sectionOrder: [...prev.sectionOrder, `custom:${id}`],
    }));
    setNewCustomTitle('');
    onSelectSection(`custom:${id}`);
  };

  const removeCustomSection = (id: string) => {
    const key = `custom:${id}`;
    onChange((prev) => ({
      ...prev,
      customSections: prev.customSections.filter((c) => c.id !== id),
      sectionOrder: prev.sectionOrder.filter((s) => s !== key),
      hiddenSections: prev.hiddenSections.filter((s) => s !== key),
    }));
    if (activeSection === key) onSelectSection('personal');
  };

  const getLabel = (key: string) => {
    if (key.startsWith('custom:')) {
      return resume.customSections.find((c) => c.id === key.slice(7))?.title || 'Custom';
    }
    return SECTION_LABELS[key] || key;
  };

  const inputCls =
    'w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900 focus:outline-none focus:border-[#1E3A8A]';
  const labelCls = 'block text-xs font-medium text-slate-600 mb-1';

  return (
    <div className="flex flex-col h-full">
      {/* Section Index / Reorder Rail */}
      <div className="p-3 border-b border-slate-200/80 bg-slate-50/60">
        <div className="text-[11px] font-medium text-slate-500 px-1.5 mb-2">
          Sections (select to edit or reorder)
        </div>
        <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto editor-scroll">
          <button
            type="button"
            onClick={() => onSelectSection('personal')}
            className={`w-full text-left px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              activeSection === 'personal'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            Personal Information
          </button>

          {resume.sectionOrder.map((key, idx) => {
            const isHidden = resume.hiddenSections.includes(key);
            const active = activeSection === key;
            return (
              <div
                key={key}
                className={`flex items-center gap-1 rounded-md px-1 ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-200/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection(key)}
                  className={`flex-1 text-left px-1.5 py-1.5 text-xs font-medium truncate cursor-pointer ${
                    isHidden && !active ? 'opacity-50 line-through' : ''
                  }`}
                >
                  {getLabel(key)}
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(key, -1)}
                  disabled={idx === 0}
                  className="p-1 opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                  aria-label={`Move ${getLabel(key)} up`}
                >
                  <ChevronUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(key, 1)}
                  disabled={idx === resume.sectionOrder.length - 1}
                  className="p-1 opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                  aria-label={`Move ${getLabel(key)} down`}
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSectionVisibility(key)}
                  className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                  aria-label={isHidden ? `Show ${getLabel(key)}` : `Hide ${getLabel(key)}`}
                  title={isHidden ? 'Show in preview' : 'Hide from preview'}
                >
                  {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                </button>
              </div>
            );
          })}
        </div>

        {/* Add Custom Section */}
        <div className="mt-2.5 flex items-center gap-1.5 px-1">
          <input
            type="text"
            value={newCustomTitle}
            onChange={(e) => setNewCustomTitle(e.target.value)}
            placeholder="Add custom section…"
            maxLength={50}
            className="flex-1 min-w-0 px-2 py-1 text-xs border border-slate-200 rounded bg-white focus:outline-none focus:border-[#1E3A8A]"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomSection();
              }
            }}
          />
          <button
            type="button"
            onClick={addCustomSection}
            className="p-1.5 bg-white border border-slate-200 rounded text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Add custom section"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Active Section Form */}
      <div className="flex-1 overflow-y-auto editor-scroll p-4 space-y-4">
        {activeSection === 'personal' && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Personal Information</h3>
            {(
              [
                ['fullName', 'Full name', 'Claire Takahashi'],
                ['headline', 'Target role / headline', 'Senior Software Engineer'],
                ['email', 'Email', 'name@example.com'],
                ['phone', 'Phone', '+1 (555) 123-4567'],
                ['location', 'Location', 'City, Country'],
                ['linkedin', 'LinkedIn', 'linkedin.com/in/username'],
                ['github', 'GitHub', 'github.com/username'],
                ['website', 'Website', 'yourname.com'],
                ['portfolio', 'Portfolio', 'portfolio.example.com'],
              ] as const
            ).map(([field, label, placeholder]) => (
              <div key={field}>
                <label className={labelCls}>{label}</label>
                <input
                  type="text"
                  value={resume.personal[field]}
                  placeholder={placeholder}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, [field]: e.target.value },
                    }))
                  }
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        )}

        {activeSection === 'summary' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Professional Summary</h3>
              <button
                type="button"
                onClick={() =>
                  onRequestAi({
                    mode: 'summary',
                    inputText: resume.summary,
                    label: 'Professional Summary',
                    onApply: (text) => onChange((p) => ({ ...p, summary: text })),
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A8A] bg-blue-50 hover:bg-blue-100 rounded cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                <span>AI Draft</span>
              </button>
            </div>
            <textarea
              rows={7}
              value={resume.summary}
              onChange={(e) => onChange((p) => ({ ...p, summary: e.target.value }))}
              placeholder="Write 2–4 concise sentences summarizing your experience, core strengths, and the role you are targeting."
              className={inputCls}
              maxLength={4000}
            />
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="tabular-nums">{resume.summary.length} / 4000 chars</span>
              {resume.summary.trim() && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestAi({
                      mode: 'grammar',
                      inputText: resume.summary,
                      label: 'Grammar & Clarity Check',
                      onApply: (text) => onChange((p) => ({ ...p, summary: text })),
                    })
                  }
                  className="text-[#1E3A8A] hover:underline cursor-pointer"
                >
                  Check grammar
                </button>
              )}
            </div>
          </div>
        )}

        {activeSection === 'experience' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Work Experience</h3>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    experiences: [
                      ...p.experiences,
                      {
                        id: createId('exp'),
                        role: '',
                        company: '',
                        location: '',
                        startDate: '',
                        endDate: '',
                        current: false,
                        bullets: [''],
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add role</span>
              </button>
            </div>

            {resume.experiences.length === 0 && (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-md">
                No experience entries yet. Add your first role or internship.
              </p>
            )}

            {resume.experiences.map((exp, idx) => (
              <div key={exp.id} className="p-3 border border-slate-200 rounded-md bg-slate-50/50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    {exp.role || `Role ${idx + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        experiences: p.experiences.filter((e) => e.id !== exp.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                    aria-label="Remove experience"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Job title"
                  value={exp.role}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      experiences: p.experiences.map((item) =>
                        item.id === exp.id ? { ...item, role: e.target.value } : item
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Company"
                    value={exp.company}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        experiences: p.experiences.map((item) =>
                          item.id === exp.id ? { ...item, company: e.target.value } : item
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Location"
                    value={exp.location}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        experiences: p.experiences.map((item) =>
                          item.id === exp.id ? { ...item, location: e.target.value } : item
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Start (e.g. Jan 2023)"
                    value={exp.startDate}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        experiences: p.experiences.map((item) =>
                          item.id === exp.id ? { ...item, startDate: e.target.value } : item
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="End date"
                    disabled={exp.current}
                    value={exp.current ? 'Present' : exp.endDate}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        experiences: p.experiences.map((item) =>
                          item.id === exp.id ? { ...item, endDate: e.target.value } : item
                        ),
                      }))
                    }
                    className={`${inputCls} disabled:bg-slate-100`}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exp.current}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        experiences: p.experiences.map((item) =>
                          item.id === exp.id ? { ...item, current: e.target.checked } : item
                        ),
                      }))
                    }
                  />
                  <span>I currently work here</span>
                </label>

                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-600">Achievements / bullets</span>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestAi({
                          mode: 'experience',
                          inputText: exp.bullets.filter(Boolean).join('\n'),
                          label: `Polish bullets for ${exp.role || 'role'}`,
                          onApply: (text) => {
                            const nextBullets = text
                              .split('\n')
                              .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
                              .filter(Boolean);
                            if (nextBullets.length > 0) {
                              onChange((p) => ({
                                ...p,
                                experiences: p.experiences.map((item) =>
                                  item.id === exp.id ? { ...item, bullets: nextBullets } : item
                                ),
                              }));
                            }
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Improve with AI</span>
                    </button>
                  </div>
                  {exp.bullets.map((b, bIdx) => (
                    <div key={bIdx} className="flex gap-1.5 items-start">
                      <textarea
                        rows={2}
                        value={b}
                        placeholder="Action verb + what you built or improved + real result"
                        onChange={(e) =>
                          onChange((p) => ({
                            ...p,
                            experiences: p.experiences.map((item) => {
                              if (item.id !== exp.id) return item;
                              const next = [...item.bullets];
                              next[bIdx] = e.target.value;
                              return { ...item, bullets: next };
                            }),
                          }))
                        }
                        className="flex-1 px-2 py-1.5 text-xs border border-slate-200 rounded bg-white focus:outline-none focus:border-[#1E3A8A]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChange((p) => ({
                            ...p,
                            experiences: p.experiences.map((item) => {
                              if (item.id !== exp.id) return item;
                              return {
                                ...item,
                                bullets: item.bullets.filter((_, i) => i !== bIdx),
                              };
                            }),
                          }))
                        }
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Remove bullet"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        experiences: p.experiences.map((item) =>
                          item.id === exp.id
                            ? { ...item, bullets: [...item.bullets, ''] }
                            : item
                        ),
                      }))
                    }
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    + Add bullet
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeSection === 'education' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Education</h3>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    education: [
                      ...p.education,
                      {
                        id: createId('edu'),
                        institution: '',
                        degree: '',
                        field: '',
                        location: '',
                        startDate: '',
                        endDate: '',
                        gpa: '',
                        details: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>

            {resume.education.map((ed) => (
              <div key={ed.id} className="p-3 border border-slate-200 rounded-md bg-slate-50/50 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-slate-700 truncate">
                    {ed.institution || 'Education entry'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        education: p.education.filter((i) => i.id !== ed.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Institution / University"
                  value={ed.institution}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      education: p.education.map((i) =>
                        i.id === ed.id ? { ...i, institution: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Degree (e.g. B.S.)"
                    value={ed.degree}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        education: p.education.map((i) =>
                          i.id === ed.id ? { ...i, degree: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Field of study"
                    value={ed.field}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        education: p.education.map((i) =>
                          i.id === ed.id ? { ...i, field: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Start"
                    value={ed.startDate}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        education: p.education.map((i) =>
                          i.id === ed.id ? { ...i, startDate: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="End"
                    value={ed.endDate}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        education: p.education.map((i) =>
                          i.id === ed.id ? { ...i, endDate: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="GPA"
                    value={ed.gpa}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        education: p.education.map((i) =>
                          i.id === ed.id ? { ...i, gpa: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Relevant coursework, honors, thesis…"
                  value={ed.details}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      education: p.education.map((i) =>
                        i.id === ed.id ? { ...i, details: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        )}

        {activeSection === 'skills' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Skills</h3>
              <button
                type="button"
                onClick={() =>
                  onRequestAi({
                    mode: 'skills',
                    inputText: resume.skills.map((s) => s.name).join(', '),
                    label: 'Suggest relevant skills',
                    onApply: (text) => {
                      const names = text
                        .split(/[,;\n]/)
                        .map((s) => s.replace(/^[•\-*]\s*/, '').trim())
                        .filter((s) => s.length > 0 && s.length <= 50);
                      onChange((p) => {
                        const existingNames = new Set(p.skills.map((s) => s.name.toLowerCase()));
                        const additions = names
                          .filter((n) => !existingNames.has(n.toLowerCase()))
                          .map((name) => ({ id: createId('sk'), name, category: 'Core', level: '' }));
                        return { ...p, skills: [...p.skills, ...additions].slice(0, 60) };
                      });
                    },
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A8A] bg-blue-50 hover:bg-blue-100 rounded cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>Suggest</span>
              </button>
            </div>

            <form
              className="flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSkillName.trim()) return;
                onChange((p) => ({
                  ...p,
                  skills: [
                    ...p.skills,
                    {
                      id: createId('sk'),
                      name: newSkillName.trim(),
                      category: newSkillCategory.trim() || 'Core',
                      level: '',
                    },
                  ].slice(0, 60),
                }));
                setNewSkillName('');
              }}
            >
              <input
                type="text"
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="Skill name"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
              <input
                type="text"
                value={newSkillCategory}
                onChange={(e) => setNewSkillCategory(e.target.value)}
                placeholder="Group"
                className="w-24 px-2 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Add
              </button>
            </form>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md bg-white">
              {resume.skills.length === 0 ? (
                <p className="p-4 text-xs text-slate-500 text-center">No skills added yet.</p>
              ) : (
                resume.skills.map((s) => (
                  <div key={s.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900">{s.name}</span>
                      <span className="text-slate-400"> · {s.category || 'Core'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChange((p) => ({
                          ...p,
                          skills: p.skills.filter((item) => item.id !== s.id),
                        }))
                      }
                      className="text-slate-400 hover:text-red-600 p-0.5 cursor-pointer"
                      aria-label={`Remove ${s.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeSection === 'projects' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Projects</h3>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    projects: [
                      ...p.projects,
                      {
                        id: createId('pr'),
                        name: '',
                        role: '',
                        url: '',
                        technologies: '',
                        startDate: '',
                        endDate: '',
                        bullets: [''],
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            {resume.projects.map((proj) => (
              <div key={proj.id} className="p-3 border border-slate-200 rounded-md bg-slate-50/50 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-slate-700 truncate">
                    {proj.name || 'Project'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onRequestAi({
                          mode: 'project',
                          inputText: `${proj.name} (${proj.technologies}): ${proj.bullets.join(' ')}`,
                          label: `Polish project "${proj.name || 'Untitled'}"`,
                          onApply: (text) => {
                            const bullets = text
                              .split('\n')
                              .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
                              .filter(Boolean);
                            onChange((p) => ({
                              ...p,
                              projects: p.projects.map((item) =>
                                item.id === proj.id ? { ...item, bullets } : item
                              ),
                            }));
                          },
                        })
                      }
                      className="text-[11px] font-medium text-[#1E3A8A] hover:underline px-1 cursor-pointer"
                    >
                      AI polish
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange((p) => ({
                          ...p,
                          projects: p.projects.filter((item) => item.id !== proj.id),
                        }))
                      }
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Project name"
                  value={proj.name}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      projects: p.projects.map((i) =>
                        i.id === proj.id ? { ...i, name: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Technologies"
                    value={proj.technologies}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        projects: p.projects.map((i) =>
                          i.id === proj.id ? { ...i, technologies: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="URL / GitHub"
                    value={proj.url}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        projects: p.projects.map((i) =>
                          i.id === proj.id ? { ...i, url: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <textarea
                  rows={3}
                  placeholder="One bullet per line describing purpose, approach, and outcome"
                  value={proj.bullets.join('\n')}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      projects: p.projects.map((i) =>
                        i.id === proj.id
                          ? { ...i, bullets: e.target.value.split('\n') }
                          : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        )}

        {activeSection === 'certifications' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Certifications</h3>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    certifications: [
                      ...p.certifications,
                      { id: createId('ce'), name: '', issuer: '', date: '', credentialId: '' },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            {resume.certifications.map((c) => (
              <div key={c.id} className="p-3 border border-slate-200 rounded-md bg-slate-50/50 space-y-2">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        certifications: p.certifications.filter((i) => i.id !== c.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Certification name"
                  value={c.name}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      certifications: p.certifications.map((i) =>
                        i.id === c.id ? { ...i, name: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Issuer"
                    value={c.issuer}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        certifications: p.certifications.map((i) =>
                          i.id === c.id ? { ...i, issuer: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Year / Date"
                    value={c.date}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        certifications: p.certifications.map((i) =>
                          i.id === c.id ? { ...i, date: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <input
                  type="text"
                  placeholder="Credential ID (optional)"
                  value={c.credentialId}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      certifications: p.certifications.map((i) =>
                        i.id === c.id ? { ...i, credentialId: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        )}

        {activeSection === 'awards' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Awards</h3>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    awards: [
                      ...p.awards,
                      { id: createId('aw'), title: '', issuer: '', date: '', description: '' },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            {resume.awards.map((a) => (
              <div key={a.id} className="p-3 border border-slate-200 rounded-md bg-slate-50/50 space-y-2">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        awards: p.awards.filter((i) => i.id !== a.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Award title"
                  value={a.title}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      awards: p.awards.map((i) =>
                        i.id === a.id ? { ...i, title: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Organization"
                    value={a.issuer}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        awards: p.awards.map((i) =>
                          i.id === a.id ? { ...i, issuer: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Date"
                    value={a.date}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        awards: p.awards.map((i) =>
                          i.id === a.id ? { ...i, date: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Short description"
                  value={a.description}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      awards: p.awards.map((i) =>
                        i.id === a.id ? { ...i, description: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        )}

        {activeSection === 'languages' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Languages</h3>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    languages: [
                      ...p.languages,
                      { id: createId('lg'), language: '', proficiency: 'Professional' },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            {resume.languages.map((l) => (
              <div key={l.id} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Language"
                  value={l.language}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      languages: p.languages.map((i) =>
                        i.id === l.id ? { ...i, language: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <select
                  value={l.proficiency}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      languages: p.languages.map((i) =>
                        i.id === l.id ? { ...i, proficiency: e.target.value } : i
                      ),
                    }))
                  }
                  className="px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                >
                  <option value="Native">Native</option>
                  <option value="Fluent">Fluent</option>
                  <option value="Professional">Professional</option>
                  <option value="Conversational">Conversational</option>
                  <option value="Basic">Basic</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onChange((p) => ({
                      ...p,
                      languages: p.languages.filter((i) => i.id !== l.id),
                    }))
                  }
                  className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {activeSection === 'volunteer' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Volunteer Experience</h3>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    volunteer: [
                      ...p.volunteer,
                      {
                        id: createId('vl'),
                        role: '',
                        organization: '',
                        location: '',
                        startDate: '',
                        endDate: '',
                        description: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            {resume.volunteer.map((v) => (
              <div key={v.id} className="p-3 border border-slate-200 rounded-md bg-slate-50/50 space-y-2">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        volunteer: p.volunteer.filter((i) => i.id !== v.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Role"
                  value={v.role}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      volunteer: p.volunteer.map((i) =>
                        i.id === v.id ? { ...i, role: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Organization"
                  value={v.organization}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      volunteer: p.volunteer.map((i) =>
                        i.id === v.id ? { ...i, organization: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Start"
                    value={v.startDate}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        volunteer: p.volunteer.map((i) =>
                          i.id === v.id ? { ...i, startDate: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="End"
                    value={v.endDate}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        volunteer: p.volunteer.map((i) =>
                          i.id === v.id ? { ...i, endDate: e.target.value } : i
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Describe your contribution"
                  value={v.description}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      volunteer: p.volunteer.map((i) =>
                        i.id === v.id ? { ...i, description: e.target.value } : i
                      ),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        )}

        {activeSection.startsWith('custom:') && (() => {
          const sec = resume.customSections.find((c) => c.id === activeSection.slice(7));
          if (!sec) return null;
          return (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={sec.title}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      customSections: p.customSections.map((c) =>
                        c.id === sec.id ? { ...c, title: e.target.value } : c
                      ),
                    }))
                  }
                  className="text-sm font-semibold text-slate-900 border-b border-transparent focus:border-[#1E3A8A] focus:outline-none bg-transparent flex-1"
                />
                <button
                  type="button"
                  onClick={() => removeCustomSection(sec.id)}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
              {sec.items.map((item) => (
                <div key={item.id} className="p-3 border border-slate-200 rounded-md bg-slate-50/50 space-y-2">
                  <input
                    type="text"
                    placeholder="Heading"
                    value={item.heading}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        customSections: p.customSections.map((c) =>
                          c.id === sec.id
                            ? {
                                ...c,
                                items: c.items.map((it) =>
                                  it.id === item.id ? { ...it, heading: e.target.value } : it
                                ),
                              }
                            : c
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Subheading"
                      value={item.subheading}
                      onChange={(e) =>
                        onChange((p) => ({
                          ...p,
                          customSections: p.customSections.map((c) =>
                            c.id === sec.id
                              ? {
                                  ...c,
                                  items: c.items.map((it) =>
                                    it.id === item.id ? { ...it, subheading: e.target.value } : it
                                  ),
                                }
                              : c
                          ),
                        }))
                      }
                      className={inputCls}
                    />
                    <input
                      type="text"
                      placeholder="Date"
                      value={item.date}
                      onChange={(e) =>
                        onChange((p) => ({
                          ...p,
                          customSections: p.customSections.map((c) =>
                            c.id === sec.id
                              ? {
                                  ...c,
                                  items: c.items.map((it) =>
                                    it.id === item.id ? { ...it, date: e.target.value } : it
                                  ),
                                }
                              : c
                          ),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Details"
                    value={item.description}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        customSections: p.customSections.map((c) =>
                          c.id === sec.id
                            ? {
                                ...c,
                                items: c.items.map((it) =>
                                  it.id === item.id ? { ...it, description: e.target.value } : it
                                ),
                              }
                            : c
                        ),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    customSections: p.customSections.map((c) =>
                      c.id === sec.id
                        ? {
                            ...c,
                            items: [
                              ...c.items,
                              { id: createId('csi'), heading: '', subheading: '', date: '', description: '' },
                            ],
                          }
                        : c
                    ),
                  }))
                }
                className="text-xs font-medium text-[#1E3A8A] hover:underline cursor-pointer"
              >
                + Add entry
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
