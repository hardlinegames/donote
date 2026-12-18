import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useT } from '../i18n/useT';
import { TEMPLATES, TEMPLATE_MAP, type TemplateId } from '../data/templates';
import { Modal } from './Modal';
import { BoardGlyph } from './BoardGlyph';

export function TemplateModal() {
  const t = useT();
  const open = useAppStore((state) => state.newBoardOpen);
  const setOpen = useAppStore((state) => state.setNewBoardOpen);
  const createBoard = useAppStore((state) => state.createBoard);
  const [templateId, setTemplateId] = useState<TemplateId>('blank');
  const [title, setTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const defaultTitle = (id: TemplateId) => t(`templates.${id}.defaultTitle`);

  useEffect(() => {
    if (!open) return;
    setTemplateId('blank');
    setTitle(t('templates.blank.defaultTitle'));
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const selected = TEMPLATE_MAP[templateId];
  const close = () => setOpen(false);
  const chooseTemplate = (id: TemplateId) => {
    setTemplateId(id);
    setTitle(defaultTitle(id));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    createBoard(title.trim() || defaultTitle(templateId), templateId);
  };

  return (
    <Modal onClose={close} label={t('templates.title')} width={700} className="template-modal">
      <form onSubmit={submit}>
        <div className="modal-head">
          <span className="eyebrow">{t('templates.eyebrow')}</span>
          <h2 className="modal-title">{t('templates.title')}</h2>
          <p className="modal-subtitle">{t('templates.subtitle')}</p>
        </div>

        <div className="template-grid" role="radiogroup" aria-label={t('templates.gridAria')}>
          {TEMPLATES.map((template) => {
            const active = template.id === templateId;
            return (
              <button
                key={template.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`template-card ${active ? 'is-selected' : ''}`}
                onClick={() => chooseTemplate(template.id)}
              >
                <span className={`template-icon tint-${template.tint}`}>
                  <BoardGlyph icon={template.icon} size={19} strokeWidth={1.9} />
                </span>
                <span className="template-copy">
                  <span className="template-name">{t(`templates.${template.id}.name`)}</span>
                  <span className="template-desc">{t(`templates.${template.id}.desc`)}</span>
                </span>
              </button>
            );
          })}
        </div>

        <label className="field-label" htmlFor="new-board-title">
          {t('templates.nameLabel')}
        </label>
        <input
          id="new-board-title"
          ref={inputRef}
          className="text-input text-input-lg"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={t('templates.placeholder')}
          maxLength={70}
          autoComplete="off"
        />

        <div className="template-foot">
          <span className="template-hint">
            <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
            {t(`templates.${selected.id}.name`)}: {t(`templates.${selected.id}.desc`)}
          </span>
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={close}>
              {t('templates.cancel')}
            </button>
            <button type="submit" className="btn btn-primary">
              {t('templates.create')}
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
