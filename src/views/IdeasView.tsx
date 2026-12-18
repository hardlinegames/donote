import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Cog,
  Dices,
  Flame,
  Gamepad2,
  Globe2,
  LayoutGrid,
  Loader2,
  Lock,
  LockOpen,
  Palette,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { GeneratedIdea, SavedIdea, SlotCategory } from '../lib/types';
import { SLOT_DEFS } from '../data/ideaData';
import {
  ALL_UNLOCKED,
  buildIdea,
  countUnlocked,
  maskOnly,
  rollSlots,
  slotsFromIdea,
  type LockState,
  type SlotState,
} from '../lib/ideaGenerator';
import { formatRelative, truncate } from '../lib/format';
import { Modal } from '../components/Modal';
import { BoardGlyph } from '../components/BoardGlyph';

const CATEGORY_ICONS: Record<SlotCategory, LucideIcon> = {
  genre: Gamepad2,
  world: Globe2,
  mechanic: Cog,
  twist: Shuffle,
  mood: Palette,
  constraint: Flame,
};

function BoardPickerModal({ idea, onClose }: { idea: GeneratedIdea; onClose: () => void }) {
  const boards = useAppStore((state) => state.workspace.boards);
  const addIdeaToBoard = useAppStore((state) => state.addIdeaToBoard);
  const setNewBoardOpen = useAppStore((state) => state.setNewBoardOpen);
  const notify = useAppStore((state) => state.notify);

  return (
    <Modal onClose={onClose} label="Idee auf ein Board legen" width={500}>
      <div className="modal-head">
        <span className="eyebrow">Auf Board legen</span>
        <h2 className="modal-title">Wohin mit dieser Idee?</h2>
        <p className="modal-subtitle">
          „{truncate(idea.title, 64)}“ wird als Notiz mit Pitch, Wendung und Denkfragen abgelegt.
        </p>
      </div>

      {boards.length === 0 ? (
        <div className="picker-empty">
          <p>Du hast noch kein Board. Erstelle zuerst eines, dann findest du es hier.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose();
              setNewBoardOpen(true);
            }}
          >
            <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
            Neues Board erstellen
          </button>
        </div>
      ) : (
        <div className="picker-list">
          {[...boards]
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((board) => (
              <button
                key={board.id}
                type="button"
                className="picker-board"
                onClick={() => {
                  onClose();
                  addIdeaToBoard(board.id, idea);
                  notify(`Idee auf „${board.title}“ gelegt.`);
                }}
              >
                <span className={`board-glyph board-glyph-lg tint-${board.tint}`}>
                  <BoardGlyph icon={board.icon} size={16} strokeWidth={2} />
                </span>
                <span className="picker-board-copy">
                  <strong>{board.title}</strong>
                  <span>
                    {board.items.length} {board.items.length === 1 ? 'Karte' : 'Karten'} · {truncate(board.description, 54)}
                  </span>
                </span>
                <ChevronRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
            ))}
        </div>
      )}
    </Modal>
  );
}

export function IdeasView() {
  const savedIdeas = useAppStore((state) => state.workspace.ideas);
  const saveIdea = useAppStore((state) => state.saveIdea);
  const deleteSavedIdea = useAppStore((state) => state.deleteSavedIdea);
  const notify = useAppStore((state) => state.notify);
  const reduceMotion = useAppStore((state) => state.settings.reduceMotion);

  const initialSlotsRef = useRef<SlotState | null>(null);
  if (initialSlotsRef.current === null) initialSlotsRef.current = rollSlots();

  const [slots, setSlots] = useState<SlotState>(initialSlotsRef.current);
  const slotsRef = useRef(slots);
  const [idea, setIdea] = useState<GeneratedIdea>(() => buildIdea(initialSlotsRef.current as SlotState));
  const [locked, setLocked] = useState<LockState>({ ...ALL_UNLOCKED });
  const [rolling, setRolling] = useState(false);
  const [rollingTarget, setRollingTarget] = useState<SlotCategory | 'all' | null>(null);
  const [pickerIdea, setPickerIdea] = useState<GeneratedIdea | null>(null);
  const rollTimerRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) window.clearTimeout(rollTimerRef.current);
    };
  }, []);

  const reroll = (category?: SlotCategory) => {
    if (rolling) return;
    if (!category && countUnlocked(locked) === 0) {
      notify('Alle Bausteine sind gesperrt. Öffne ein Schloss, um neu zu kombinieren.');
      return;
    }
    const mask = category ? maskOnly(category) : locked;
    const finish = () => {
      const next = rollSlots(slotsRef.current, mask);
      slotsRef.current = next;
      setSlots(next);
      setIdea(buildIdea(next));
      setRolling(false);
      setRollingTarget(null);
      rollTimerRef.current = null;
    };
    if (reduceMotion) {
      finish();
      return;
    }
    setRolling(true);
    setRollingTarget(category ?? 'all');
    rollTimerRef.current = window.setTimeout(finish, 560);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key !== 'Enter') return;
      if (document.querySelector('.modal-backdrop')) return;
      event.preventDefault();
      reroll();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const toggleLock = (category: SlotCategory) => {
    setLocked((previous) => ({ ...previous, [category]: !previous[category] }));
  };

  const lockedCount = SLOT_DEFS.length - countUnlocked(locked);
  const alreadySaved = savedIdeas.some(
    (saved) => saved.title === idea.title && saved.slotIds.genre === idea.slotIds.genre && saved.slotIds.world === idea.slotIds.world,
  );

  const handleSave = () => {
    if (alreadySaved || rolling) return;
    if (saveIdea(idea)) notify('Idee gespeichert.');
  };

  const loadSaved = (saved: SavedIdea) => {
    const next = slotsFromIdea(saved, slotsRef.current);
    slotsRef.current = next;
    setSlots(next);
    setIdea({
      title: saved.title,
      pitch: saved.pitch,
      values: saved.values,
      slotIds: saved.slotIds,
      questions: saved.questions,
    });
    setLocked({ ...ALL_UNLOCKED });
    scrollRef.current?.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    notify('Gespeicherte Idee geladen.');
  };

  return (
    <div className="page view-scroll ideas-view" ref={scrollRef}>
      <header className="page-head">
        <div>
          <span className="eyebrow">Ideenfinder</span>
          <h1 className="page-title">Finder für neue Spielideen</h1>
          <p className="page-subtitle">
            Sechs Bausteine, eine unerwartete Kombination. Sperre, was bleiben soll, und lass den Rest würfeln.
          </p>
        </div>
        <div className="page-head-actions">
          <span className="offline-tag">
            <span className="offline-dot" aria-hidden="true" />
            Offline &amp; ohne Vorlage
          </span>
        </div>
      </header>

      <div className="ideas-grid">
        <section className="slots-panel" aria-label="Bausteine">
          <div className="section-row">
            <div>
              <h2 className="section-title">Bausteine</h2>
              <p className="section-sub">Kombiniere frei – oder sperre einzelne Bausteine mit dem Schloss.</p>
            </div>
            <span className="lock-summary">{lockedCount > 0 ? `${lockedCount} gesperrt` : 'Alles frei'}</span>
          </div>

          <div className="slot-grid">
            {SLOT_DEFS.map((def) => {
              const Icon = CATEGORY_ICONS[def.key];
              const entry = slots[def.key];
              const isLocked = locked[def.key];
              const isRolling = rolling && (rollingTarget === 'all' ? !isLocked : rollingTarget === def.key);
              return (
                <article key={def.key} className={`slot-card ${isLocked ? 'is-locked' : ''} ${isRolling ? 'is-rolling' : ''}`}>
                  <div className="slot-top">
                    <span className={`slot-icon slot-icon-${def.key}`}>
                      <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="slot-label">{def.label}</span>
                    <span className="slot-number">{def.number}</span>
                    <div className="slot-card-actions">
                      <button
                        type="button"
                        className="slot-mini-btn"
                        onClick={() => reroll(def.key)}
                        disabled={rolling}
                        title={`${def.label} neu würfeln`}
                        aria-label={`${def.label} neu würfeln`}
                      >
                        <Dices size={14} strokeWidth={1.9} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`slot-mini-btn lock-btn ${isLocked ? 'is-active' : ''}`}
                        onClick={() => toggleLock(def.key)}
                        aria-pressed={isLocked}
                        aria-label={isLocked ? `${def.label} entsperren` : `${def.label} sperren`}
                        title={isLocked ? 'Baustein entsperren' : 'Baustein sperren'}
                      >
                        {isLocked ? <Lock size={13} strokeWidth={2.1} aria-hidden="true" /> : <LockOpen size={13} strokeWidth={1.9} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                  <div className="slot-value">
                    {entry.title ? (
                      <>
                        <strong>{entry.title}</strong>
                        <span className="slot-detail">{entry.detail ?? entry.text}</span>
                      </>
                    ) : (
                      <span>{entry.text}</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="slots-actions">
            <button type="button" className="btn btn-primary btn-lg reroll-btn" onClick={() => reroll()} disabled={rolling}>
              {rolling ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Dices size={18} strokeWidth={2} aria-hidden="true" />}
              {rolling ? 'Kombiniere …' : 'Neu kombinieren'}
              <kbd>⌘↵</kbd>
            </button>
            <span className="slots-tip">Tipp: Mit dem Würfel oben rechts tauschst du nur einen Baustein.</span>
          </div>
        </section>

        <section className={`idea-result ${rolling ? 'is-rolling' : ''}`} aria-live="polite" aria-busy={rolling} aria-label="Aktuelle Ideenskizze">
          <div className="idea-result-head">
            <span className="eyebrow">Ideenskizze</span>
            <span className="idea-result-tag">
              <Sparkles size={13} strokeWidth={1.9} aria-hidden="true" />
              Nur für dich
            </span>
          </div>

          <div className="idea-result-body">
            <h2 className="idea-title">{idea.title}</h2>
            <p className="idea-pitch">{idea.pitch}</p>

            <div className="idea-block idea-twist">
              <span className="idea-label">Der Dreh</span>
              <p>{idea.values.twist}</p>
            </div>

            <div className="idea-pair">
              <div className="idea-block">
                <span className="idea-label">Look &amp; Gefühl</span>
                <p>{idea.values.mood}</p>
              </div>
              <div className="idea-block idea-challenge">
                <span className="idea-label">Challenge</span>
                <p>{idea.values.constraint}</p>
              </div>
            </div>

            <div className="idea-block idea-questions">
              <span className="idea-label">Weiterdenken</span>
              <ol>
                {idea.questions.map((question, index) => (
                  <li key={question}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    {question}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="idea-result-actions">
            <button type="button" className="btn btn-primary" onClick={handleSave} disabled={rolling || alreadySaved}>
              {alreadySaved ? <BookmarkCheck size={16} strokeWidth={2} aria-hidden="true" /> : <Bookmark size={16} strokeWidth={2} aria-hidden="true" />}
              {alreadySaved ? 'Gespeichert' : 'Idee speichern'}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setPickerIdea(idea)} disabled={rolling}>
              <LayoutGrid size={16} strokeWidth={1.9} aria-hidden="true" />
              Auf Board legen
            </button>
          </div>
        </section>
      </div>

      <section className="saved-section" aria-label="Gespeicherte Ideen">
        <div className="section-row">
          <div>
            <h2 className="section-title">Gespeicherte Ideen</h2>
            <p className="section-sub">Deine Funken für später – sie bleiben lokal auf diesem Mac.</p>
          </div>
          <span className="lock-summary">{savedIdeas.length}</span>
        </div>

        {savedIdeas.length === 0 ? (
          <div className="saved-empty">
            <span className="saved-empty-icon">
              <Bookmark size={20} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <p>Noch nichts gespeichert. Wenn dich eine Skizze nicht loslässt, heb sie hier auf.</p>
          </div>
        ) : (
          <div className="saved-grid">
            {savedIdeas.map((saved) => (
              <article key={saved.id} className="saved-card">
                <div className="saved-card-head">
                  <span className="saved-chip">{saved.values.genre}</span>
                  <span className="saved-date">{formatRelative(saved.createdAt)}</span>
                </div>
                <h3>{saved.title}</h3>
                <p>{truncate(saved.pitch, 185)}</p>
                <div className="saved-actions">
                  <button type="button" className="text-btn" onClick={() => loadSaved(saved)}>
                    <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
                    Laden
                  </button>
                  <button type="button" className="text-btn" onClick={() => setPickerIdea(saved)}>
                    <LayoutGrid size={15} strokeWidth={1.9} aria-hidden="true" />
                    Aufs Board
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm saved-delete"
                    onClick={() => {
                      deleteSavedIdea(saved.id);
                      notify('Gespeicherte Idee gelöscht.');
                    }}
                    title="Gespeicherte Idee löschen"
                    aria-label={`Gespeicherte Idee ${saved.title} löschen`}
                  >
                    <Trash2 size={15} strokeWidth={1.9} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {pickerIdea && <BoardPickerModal idea={pickerIdea} onClose={() => setPickerIdea(null)} />}
    </div>
  );
}
