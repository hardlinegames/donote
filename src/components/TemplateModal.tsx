import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { TEMPLATES, TEMPLATE_MAP, type TemplateId } from '../data/templates';
import { Modal } from './Modal';
import { BoardGlyph } from './BoardGlyph';

const DEFAULT_TITLES: Record<TemplateId, string> = {
  blank: 'Neues Board',
  concept: 'Mein Spielkonzept',
  level: 'Level-Konzept',
  mechanic: 'Mechanik-Labor',
  sprint: 'Ideen-Sprint',
};

export function TemplateModal() {
  const open = useAppStore((state) => state.newBoardOpen);
  const setOpen = useAppStore((state) => state.setNewBoardOpen);
  const createBoard = useAppStore((state) => state.createBoard);
  const [templateId, setTemplateId] = useState<TemplateId>('blank');
  const [title, setTitle] = useState(DEFAULT_TITLES.blank);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTemplateId('blank');
    setTitle(DEFAULT_TITLES.blank);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  if (!open) return null;

  const selected = TEMPLATE_MAP[templateId];
  const close = () => setOpen(false);
  const chooseTemplate = (id: TemplateId) => {
    setTemplateId(id);
    setTitle(DEFAULT_TITLES[id]);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    createBoard(title.trim() || DEFAULT_TITLES[templateId], templateId);
  };

  return (
    <Modal onClose={close} label="Neues Board erstellen" width={700} className="template-modal">
      <form onSubmit={submit}>
        <div className="modal-head">
          <span className="eyebrow">Neuer Denkraum</span>
          <h2 className="modal-title">Neues Board</h2>
          <p className="modal-subtitle">Wähle einen Startpunkt. Du kannst alles später umbauen, ergänzen oder löschen.</p>
        </div>

        <div className="template-grid" role="radiogroup" aria-label="Board-Vorlage">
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
                  <span className="template-name">{template.name}</span>
                  <span className="template-desc">{template.description}</span>
                </span>
              </button>
            );
          })}
        </div>

        <label className="field-label" htmlFor="new-board-title">
          Name des Boards
        </label>
        <input
          id="new-board-title"
          ref={inputRef}
          className="text-input text-input-lg"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="z. B. Mein neues Spiel"
          maxLength={70}
          autoComplete="off"
        />

        <div className="template-foot">
          <span className="template-hint">
            <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
            {selected.name}: {selected.description}
          </span>
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={close}>
              Abbrechen
            </button>
            <button type="submit" className="btn btn-primary">
              Board erstellen
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
