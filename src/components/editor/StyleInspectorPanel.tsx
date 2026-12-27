import type { ResumeDocument, TemplateId, LayoutMode, PageSize } from '../../types/resume';
import {
  TEMPLATES,
  RESUME_FONT_OPTIONS,
  COLOR_SWATCHES,
  GRADUATE_SECTION_ORDER,
  DEFAULT_SECTION_ORDER,
  getDefaultStyleForTemplate,
} from '../../lib/resumeUtils';

interface StyleInspectorPanelProps {
  resume: ResumeDocument;
  onChange: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
}

export function StyleInspectorPanel({ resume, onChange }: StyleInspectorPanelProps) {
  const { style } = resume;

  const switchTemplate = (templateId: TemplateId) => {
    const defaults = getDefaultStyleForTemplate(templateId);
    onChange((prev) => ({
      ...prev,
      templateId,
      style: {
        ...defaults,
        pageSize: prev.style.pageSize,
      },
      sectionOrder:
        templateId === 'graduate' && prev.sectionOrder.join(',') === DEFAULT_SECTION_ORDER.join(',')
          ? [...GRADUATE_SECTION_ORDER]
          : prev.sectionOrder,
    }));
  };

  const updateStyle = <K extends keyof ResumeDocument['style']>(
    key: K,
    value: ResumeDocument['style'][K]
  ) => {
    onChange((prev) => ({
      ...prev,
      style: {
        ...prev.style,
        [key]: value,
      },
    }));
  };

  return (
    <div className="h-full overflow-y-auto editor-scroll p-4 space-y-6">
      {/* Template Switcher */}
      <div>
        <h3 className="text-xs font-semibold text-slate-900 mb-2.5">Template</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {TEMPLATES.map((tpl) => {
            const active = resume.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => switchTemplate(tpl.id)}
                className={`px-2.5 py-2 text-left text-xs rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1E3A8A] bg-blue-50/50 text-slate-900 font-semibold'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <div className="truncate">{tpl.name.split(' ')[0]}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Typography */}
      <div className="space-y-3 pt-4 border-t border-slate-200/80">
        <h3 className="text-xs font-semibold text-slate-900">Typography</h3>
        <label className="block text-xs text-slate-600">
          Font family
          <select
            value={style.fontFamily}
            onChange={(e) => updateStyle('fontFamily', e.target.value)}
            className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900 focus:outline-none focus:border-[#1E3A8A]"
          >
            {RESUME_FONT_OPTIONS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>

        <div>
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>Font size</span>
            <span className="font-mono tabular-nums">{style.fontSize} pt</span>
          </div>
          <input
            type="range"
            min={8}
            max={13}
            step={0.5}
            value={style.fontSize}
            onChange={(e) => updateStyle('fontSize', Number(e.target.value))}
            className="w-full accent-[#1E3A8A]"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>Line spacing</span>
            <span className="font-mono tabular-nums">{style.lineHeight.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={1.15}
            max={1.85}
            step={0.05}
            value={style.lineHeight}
            onChange={(e) => updateStyle('lineHeight', Number(e.target.value))}
            className="w-full accent-[#1E3A8A]"
          />
        </div>
      </div>

      {/* Colors */}
      <div className="space-y-3 pt-4 border-t border-slate-200/80">
        <h3 className="text-xs font-semibold text-slate-900">Colors</h3>
        <div>
          <div className="text-xs text-slate-600 mb-2">Primary accent</div>
          <div className="flex items-center gap-2 flex-wrap">
            {COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                onClick={() => updateStyle('primaryColor', sw.hex)}
                title={sw.name}
                aria-label={`Select color ${sw.name}`}
                className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                  style.primaryColor.toLowerCase() === sw.hex.toLowerCase()
                    ? 'ring-2 ring-offset-2 ring-slate-900 scale-105'
                    : 'border border-slate-200'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
            <input
              type="color"
              value={style.primaryColor}
              onChange={(e) => updateStyle('primaryColor', e.target.value)}
              aria-label="Custom primary color"
              className="w-6 h-6 rounded border border-slate-200 cursor-pointer p-0"
            />
          </div>
        </div>

        <label className="flex items-center justify-between text-xs text-slate-600">
          <span>Body text color</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px]">{style.textColor}</span>
            <input
              type="color"
              value={style.textColor}
              onChange={(e) => updateStyle('textColor', e.target.value)}
              className="w-6 h-6 rounded border border-slate-200 cursor-pointer p-0"
            />
          </div>
        </label>
      </div>

      {/* Spacing & Page */}
      <div className="space-y-3 pt-4 border-t border-slate-200/80">
        <h3 className="text-xs font-semibold text-slate-900">Layout & Spacing</h3>

        <div>
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>Page margins</span>
            <span className="font-mono tabular-nums">{style.marginMm} mm</span>
          </div>
          <input
            type="range"
            min={10}
            max={26}
            step={1}
            value={style.marginMm}
            onChange={(e) => updateStyle('marginMm', Number(e.target.value))}
            className="w-full accent-[#1E3A8A]"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>Section spacing</span>
            <span className="font-mono tabular-nums">{style.sectionSpacing} px</span>
          </div>
          <input
            type="range"
            min={8}
            max={26}
            step={1}
            value={style.sectionSpacing}
            onChange={(e) => updateStyle('sectionSpacing', Number(e.target.value))}
            className="w-full accent-[#1E3A8A]"
          />
        </div>

        <div>
          <div className="text-xs text-slate-600 mb-1.5">Page size</div>
          <div className="grid grid-cols-2 gap-1.5">
            {(['a4', 'letter'] as PageSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => updateStyle('pageSize', sz)}
                className={`py-1.5 text-xs font-medium rounded border cursor-pointer ${
                  style.pageSize === sz
                    ? 'border-[#1E3A8A] bg-blue-50/50 text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {sz === 'a4' ? 'A4 (210×297)' : 'Letter (8.5×11)'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-600 mb-1.5">Layout option</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['single', 'Single'],
                ['sidebar', '2-Col'],
                ['compact', 'Compact'],
              ] as Array<[LayoutMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateStyle('layoutMode', mode)}
                className={`py-1.5 text-xs font-medium rounded border cursor-pointer ${
                  style.layoutMode === mode
                    ? 'border-[#1E3A8A] bg-blue-50/50 text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
