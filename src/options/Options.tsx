import React, { useEffect, useRef, useState } from 'react';
import { Goal, GoalStore } from '../types';
import { getStore, setStore } from '../utils/storage';

function extractUrls(text: string): string[] {
  const m = text.match(/https?:\/\/[^\s]+/g);
  return m ? [...new Set(m)] : [];
}

const MAX_GOALS = 10;
const FONT_SANS = "'Space Grotesk', sans-serif";
const FONT_MONO = "'Space Mono', monospace";
const BG_URL = 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80';

const T = {
  text: '#e8e8e8',
  muted: 'rgba(232,232,232,0.36)',
  border: 'rgba(232,232,232,0.07)',
  border2: 'rgba(232,232,232,0.14)',
  surface: 'rgba(18,18,18,0.62)',
  surfaceHover: 'rgba(255,255,255,0.04)',
  accent: '#e8e8e8',
  accentText: '#0d0d0d',
  cardBorder: 'rgba(232,232,232,0.1)',
  cardBorderFocus: 'rgba(232,232,232,0.24)',
};

interface GoalDraft {
  id: string;
  text: string;
  completed: boolean;
  description: string;
  reward: string;
}

type Setter = React.Dispatch<React.SetStateAction<GoalDraft[]>>;
type Period = 'today' | 'weekly' | 'monthly' | 'yearly';

function emptyDraft(): GoalDraft {
  return { id: crypto.randomUUID(), text: '', completed: false, description: '', reward: '' };
}
function draftsFromGoals(goals: Goal[]): GoalDraft[] {
  return goals.map(g => ({ id: g.id, text: g.text, completed: g.completed, description: g.description ?? '', reward: g.reward ?? '' }));
}
function buildGoals(drafts: GoalDraft[]): Goal[] {
  return drafts.filter(d => d.text.trim()).map(d => ({
    id: d.id, text: d.text.trim(), completed: d.completed,
    ...(d.description.trim() ? { description: d.description.trim() } : {}),
    ...(d.reward.trim() ? { reward: d.reward.trim() } : {}),
  }));
}

// ─── Goal Card — goal text + notes as one visual unit ─────────────────────────
function GoalCard({
  draft, index, isExpanded, onUpdate, onRemove, onToggleExpanded, canRemove, autoFocusNotes, category, onMove,
}: {
  draft: GoalDraft;
  index: number;
  isExpanded: boolean;
  onUpdate: (patch: Partial<Omit<GoalDraft, 'id'>>) => void;
  onRemove: () => void;
  onToggleExpanded: () => void;
  canRemove: boolean;
  autoFocusNotes: boolean;
  category: Period;
  onMove: (id: string, from: Period, to: Period) => void;
}) {
  const [focused, setFocused] = useState(false);
  const [showMove, setShowMove] = useState(false);
  const [showReward, setShowReward] = useState(() => (draft.reward ?? '').trim().length > 0);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const hasNotes = draft.description.trim().length > 0;
  const moveRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isExpanded && autoFocusNotes && notesRef.current) {
      notesRef.current.focus();
    }
  }, [isExpanded, autoFocusNotes]);

  useEffect(() => {
    if (!showMove) return;
    function onDocClick(e: MouseEvent) {
      if (moveRef.current && !moveRef.current.contains(e.target as Node)) setShowMove(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showMove]);

  const periodLabels: Record<Period, string> = { today: 'Today', weekly: 'This Week', monthly: 'This Month', yearly: 'This Year' };
  const moveOptions = (['today', 'weekly', 'monthly', 'yearly'] as const).filter(p => p !== category);

  return (
    <div style={{
      border: `1px solid ${focused ? T.cardBorderFocus : 'rgba(255,255,255,0.09)'}`,
      borderRadius: '6px',
      background: 'rgba(18,16,14,0.55)',
      backdropFilter: 'blur(16px) saturate(1.4)',
      WebkitBackdropFilter: 'blur(16px) saturate(1.4)',
      overflow: 'visible',
      transition: 'border-color 180ms',
      animation: 'fadeIn 0.18s ease-out',
    }}>
      {/* Goal text row */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '0 14px', gap: '8px' }}>
        <input
          type="text"
          value={draft.text}
          placeholder={`Goal ${index + 1}`}
          onChange={e => onUpdate({ text: e.target.value })}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{ flex: 1, background: 'none', border: 'none', outline: 'none', padding: '13px 0', fontSize: '14px', color: T.text, letterSpacing: '0.01em', fontFamily: FONT_SANS }}
        />

        {/* Move */}
        <div ref={moveRef} style={{ position: 'relative' }}>
          <button type="button" onClick={() => setShowMove(v => !v)} title="Move to..."
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: T.muted, opacity: 0.45, flexShrink: 0, transition: 'opacity 150ms', display: 'flex', alignItems: 'center' }}
            onMouseEnter={e => (e.currentTarget.style.opacity = '0.9')}
            onMouseLeave={e => (e.currentTarget.style.opacity = '0.45')}>
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
              <path d="M5 2.5l3 4-3 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2 2.5l3 4-3 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
            </svg>
          </button>
          {showMove && (
            <div style={{ position: 'absolute', top: '100%', right: 0, zIndex: 30, background: 'rgba(24,22,20,0.98)', border: `1px solid ${T.border2}`, borderRadius: '6px', padding: '4px', minWidth: '125px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)', animation: 'fadeIn 0.1s ease-out' }}>
              {moveOptions.map(p => (
                <button key={p} onClick={() => { onMove(draft.id, category, p); setShowMove(false); }}
                  style={{ display: 'block', width: '100%', background: 'none', border: 'none', padding: '7px 10px', textAlign: 'left', fontSize: '10px', color: T.muted, borderRadius: '4px', cursor: 'pointer', fontFamily: FONT_MONO, textTransform: 'uppercase' as const, letterSpacing: '0.06em', transition: 'background 100ms' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'none')}>
                  → {periodLabels[p]}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Reward toggle */}
        <button
          type="button"
          onClick={() => setShowReward(v => !v)}
          title={showReward ? 'Hide reward' : 'Add reward'}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: (draft.reward ?? '').trim().length > 0 ? T.text : T.muted, opacity: (draft.reward ?? '').trim().length > 0 ? 0.8 : 0.5, transition: 'opacity 150ms', flexShrink: 0, lineHeight: 1 }}>
          🎁
        </button>

        {/* Notes toggle */}
        <button
          type="button"
          onClick={onToggleExpanded}
          title={isExpanded ? 'Hide notes' : 'Add notes'}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px 6px', display: 'flex', alignItems: 'center', gap: '4px', color: hasNotes ? T.text : T.muted, opacity: hasNotes ? 0.8 : 0.5, transition: 'opacity 150ms', flexShrink: 0 }}>
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
            <path d="M2 2.5h9M2 5.5h9M2 8.5h5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          {hasNotes && !isExpanded && <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: T.text, opacity: 0.6 }} />}
        </button>

        {/* Remove */}
        {canRemove && (
          <button type="button" onClick={onRemove}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: T.muted, fontSize: '18px', lineHeight: 1, opacity: 0.45, flexShrink: 0, transition: 'opacity 150ms' }}
            onMouseEnter={e => (e.currentTarget.style.opacity = '0.9')}
            onMouseLeave={e => (e.currentTarget.style.opacity = '0.45')}>×</button>
        )}
      </div>

      {/* Notes section — same card, visually connected */}
      {isExpanded && (
        <div style={{ borderTop: `1px solid ${T.border}`, padding: '10px 14px 12px', animation: 'slideDown 0.2s ease-out' }}>
          <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.16em', fontWeight: 600, color: T.muted, marginBottom: '8px', fontFamily: FONT_MONO }}>
            Notes
          </div>
          <textarea
            ref={notesRef}
            value={draft.description}
            onChange={e => onUpdate({ description: e.target.value })}
            placeholder="Context, links, resources — URLs become clickable on your new tab"
            rows={3}
            style={{ display: 'block', width: '100%', background: 'none', border: 'none', outline: 'none', padding: 0, fontSize: '13px', color: 'rgba(232,232,232,0.75)', letterSpacing: '0.01em', fontFamily: FONT_SANS, resize: 'vertical', lineHeight: 1.65 }}
          />
          {/* Link preview — show URLs as clickable amber links */}
          {extractUrls(draft.description).length > 0 && (
            <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: `1px solid rgba(232,232,232,0.06)` }}>
              <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.14em', color: T.muted, fontFamily: FONT_MONO, marginBottom: '6px', opacity: 0.6 }}>Links</div>
              {extractUrls(draft.description).map(url => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'block', fontSize: '12px', color: '#E8A838', marginBottom: '3px', wordBreak: 'break-all', textDecoration: 'none', opacity: 0.85, letterSpacing: '0.01em' }}
                  onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                  onMouseLeave={e => (e.currentTarget.style.opacity = '0.85')}>
                  ↗ {url}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Reward section — independent from notes */}
      {showReward && (
        <div style={{ borderTop: `1px solid ${T.border}`, padding: '10px 14px 12px', animation: 'slideDown 0.2s ease-out' }}>
          <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.14em', color: T.muted, fontFamily: FONT_MONO, marginBottom: '6px', opacity: 0.6 }}>
            🎁 Reward
          </div>
          <input type="text" value={draft.reward} onChange={e => onUpdate({ reward: e.target.value })}
            placeholder="Coffee break, movie night…"
            style={{ display: 'block', width: '100%', background: 'none', border: 'none', outline: 'none', padding: 0, fontSize: '13px', color: 'rgba(232,232,232,0.75)', fontFamily: FONT_SANS, letterSpacing: '0.01em' }} />
        </div>
      )}
    </div>
  );
}

// ─── Category Section ─────────────────────────────────────────────────────────
function CategorySection({
  label, values, setter, expanded, setExpanded, gridCards, category, onMoveGoal,
}: {
  label: string;
  values: GoalDraft[];
  setter: Setter;
  expanded: Set<string>;
  setExpanded: React.Dispatch<React.SetStateAction<Set<string>>>;
  gridCards?: boolean;
  category: Period;
  onMoveGoal: (id: string, from: Period, to: Period) => void;
}) {
  const [newIds, setNewIds] = useState<Set<string>>(new Set());

  function toggleExpanded(id: string) {
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  function updateDraft(id: string, patch: Partial<Omit<GoalDraft, 'id'>>) {
    setter(prev => prev.map(d => d.id === id ? { ...d, ...patch } : d));
  }

  function removeDraft(id: string) {
    setter(prev => { const n = prev.filter(d => d.id !== id); return n; });
    setExpanded(prev => { const n = new Set(prev); n.delete(id); return n; });
    setNewIds(prev => { const n = new Set(prev); n.delete(id); return n; });
  }

  const visible = values.filter(d => d.text.trim());
  if (visible.length === 0) return null;

  return (
    <div style={{ marginBottom: '36px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
        <span style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.22em', fontWeight: 700, color: T.muted, fontFamily: FONT_MONO }}>
          {label}
        </span>
        <span style={{ fontSize: '9px', color: T.muted, opacity: 0.35, fontFamily: FONT_MONO }}>
          {visible.length}
        </span>
      </div>

      <div style={gridCards
        ? { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }
        : { display: 'flex', flexDirection: 'column', gap: '8px' }
      }>
        {values.map((draft, i) => (
          <GoalCard
            key={draft.id}
            draft={draft}
            index={i}
            isExpanded={expanded.has(draft.id)}
            hasNotes={draft.description.trim().length > 0}
            onUpdate={patch => updateDraft(draft.id, patch)}
            onRemove={() => removeDraft(draft.id)}
            onToggleExpanded={() => toggleExpanded(draft.id)}
            canRemove={draft.text.trim().length > 0}
            autoFocusNotes={newIds.has(draft.id)}
            category={category}
            onMove={onMoveGoal}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Rewards Section ──────────────────────────────────────────────────────────
// ─── Options Root ─────────────────────────────────────────────────────────────
export default function Options() {
  const [store, setLocalStore] = useState<GoalStore | null>(null);
  const [today, setToday] = useState<GoalDraft[]>([]);
  const [weekly, setWeekly] = useState<GoalDraft[]>([]);
  const [monthly, setMonthly] = useState<GoalDraft[]>([]);
  const [yearly, setYearly] = useState<GoalDraft[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [savedVisible, setSavedVisible] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() =>
    (localStorage.getItem('cinova-options-view') as 'grid' | 'list') ?? 'grid'
  );
  const [newGoalText, setNewGoalText] = useState('');
  const [newGoalNotes, setNewGoalNotes] = useState('');
  const [newGoalPeriod, setNewGoalPeriod] = useState<Period>('today');

  function toggleView() {
    const next = viewMode === 'grid' ? 'list' : 'grid';
    setViewMode(next);
    localStorage.setItem('cinova-options-view', next);
  }

  function handleMoveGoal(id: string, from: Period, to: Period) {
    if (from === to || !store) return;
    const sources: Record<Period, GoalDraft[]> = { today, weekly, monthly, yearly };
    const setters: Record<Period, Setter> = { today: setToday, weekly: setWeekly, monthly: setMonthly, yearly: setYearly };
    const goal = sources[from].find(g => g.id === id);
    if (!goal) return;
    const newSources: Record<Period, GoalDraft[]> = {} as Record<Period, GoalDraft[]>;
    (['today', 'weekly', 'monthly', 'yearly'] as Period[]).forEach(p => {
      newSources[p] = p === from ? sources[p].filter(g => g.id !== id) : p === to ? [...sources[p], { ...goal }] : sources[p];
    });
    setters[from](newSources[from]);
    setters[to](newSources[to]);
    const newStore: GoalStore = {
      ...store,
      today: buildGoals(newSources.today),
      weekly: buildGoals(newSources.weekly),
      monthly: buildGoals(newSources.monthly),
      yearly: buildGoals(newSources.yearly),
    };
    setStore(newStore).then(() => { setLocalStore(newStore); setIsDirty(false); });
  }

  function handleAddGoal() {
    if (!newGoalText.trim()) return;
    const goal: GoalDraft = {
      id: crypto.randomUUID(),
      text: newGoalText.trim(),
      completed: false,
      description: newGoalNotes.trim(),
    };
    const setter: Record<Period, Setter> = { today: setToday, weekly: setWeekly, monthly: setMonthly, yearly: setYearly };
    setter[newGoalPeriod](prev => [...prev, goal]);
    setExpanded(prev => new Set([...prev, goal.id]));
    setIsDirty(true);
    setNewGoalText('');
    setNewGoalNotes('');
  }

  useEffect(() => {
    getStore().then(s => {
      setLocalStore(s);
      const t = draftsFromGoals(s.today ?? []);
      const w = draftsFromGoals(s.weekly);
      const mo = draftsFromGoals(s.monthly);
      const y = draftsFromGoals(s.yearly);
      setToday(t); setWeekly(w); setMonthly(mo); setYearly(y);
      setExpanded(new Set([...t, ...w, ...mo, ...y].filter(d => d.description.trim()).map(d => d.id)));
    });
  }, []);

  async function handleSave() {
    if (!store) return;
    const newStore: GoalStore = {
      ...store,
      today: buildGoals(today),
      weekly: buildGoals(weekly),
      monthly: buildGoals(monthly),
      yearly: buildGoals(yearly),
    };
    await setStore(newStore);
    setLocalStore(newStore);
    setIsDirty(false);
    setSavedVisible(true);
    setTimeout(() => setSavedVisible(false), 2500);
  }

  const navigateBack = () => { window.location.href = chrome.runtime.getURL('src/newtab/index.html'); };

  if (!store) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: '#0d0d0d', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '16px', height: '16px', border: '1.5px solid #e8e8e8', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      </div>
    );
  }

  const sections = [
    { key: 'today' as const, label: 'Today', values: today, setter: (v: React.SetStateAction<GoalDraft[]>) => { setToday(v); setIsDirty(true); } },
    { key: 'weekly' as const, label: 'This Week', values: weekly, setter: (v: React.SetStateAction<GoalDraft[]>) => { setWeekly(v); setIsDirty(true); } },
    { key: 'monthly' as const, label: 'This Month', values: monthly, setter: (v: React.SetStateAction<GoalDraft[]>) => { setMonthly(v); setIsDirty(true); } },
    { key: 'yearly' as const, label: 'This Year', values: yearly, setter: (v: React.SetStateAction<GoalDraft[]>) => { setYearly(v); setIsDirty(true); } },
  ];

  return (
    <div style={{ minHeight: '100vh', position: 'relative', color: T.text, fontFamily: FONT_SANS, overflowY: 'auto', background: 'rgba(10,10,10,0.18)' }}>

      {/* Leave modal */}
      {showLeaveModal && (
        <div onClick={() => setShowLeaveModal(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: 'rgba(18,18,18,0.95)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', border: `1px solid ${T.border2}`, borderRadius: '12px', padding: '32px 36px', width: '440px', display: 'flex', flexDirection: 'column', gap: '14px', animation: 'fadeIn 0.15s ease-out' }}>
            <div style={{ fontSize: '17px', fontWeight: 700, color: '#ffffff' }}>Unsaved changes</div>
            <div style={{ fontSize: '13px', color: T.muted, lineHeight: 1.65 }}>Your goals haven't been saved yet. What would you like to do?</div>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button onClick={navigateBack}
                style={{ background: 'none', border: `1px solid ${T.border2}`, color: T.muted, padding: '10px 18px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', borderRadius: '5px', cursor: 'pointer', fontFamily: FONT_SANS, transition: 'border-color 150ms, color 150ms' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(232,232,232,0.3)'; e.currentTarget.style.color = T.text; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = T.border2; e.currentTarget.style.color = T.muted; }}>
                Discard & leave
              </button>
              <button onClick={async () => { setShowLeaveModal(false); await handleSave(); navigateBack(); }}
                style={{ background: '#e8e8e8', color: '#0d0d0d', border: 'none', padding: '10px 22px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', borderRadius: '5px', cursor: 'pointer', fontFamily: FONT_SANS }}>
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Background */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: '-40px', backgroundImage: `url('${BG_URL}')`, backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(34px)' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(8,8,8,0.76)' }} />
      </div>

      <div style={{ position: 'relative', zIndex: 1, maxWidth: viewMode === 'grid' ? '900px' : '600px', margin: '0 auto', padding: '52px 40px 80px' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
          <h1 style={{ margin: 0, fontSize: '26px', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1, color: '#ffffff' }}>
            Goals
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* View toggle */}
            <button onClick={toggleView} title={viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
              style={{ background: 'rgba(232,232,232,0.06)', border: 'none', cursor: 'pointer', color: T.muted, display: 'flex', alignItems: 'center', padding: '6px', borderRadius: '4px', opacity: 0.55, transition: 'opacity 150ms' }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
              onMouseLeave={e => (e.currentTarget.style.opacity = '0.55')}>
              {viewMode === 'grid' ? (
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <rect x="1" y="1" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.3" />
                  <rect x="9" y="1" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.3" />
                  <rect x="1" y="9" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.3" />
                  <rect x="9" y="9" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.3" />
                </svg>
              )}
            </button>
            <button onClick={() => { if (isDirty) { setShowLeaveModal(true); } else { navigateBack(); } }}
              style={{ background: 'none', border: `1px solid ${T.border2}`, padding: '8px 16px', fontSize: '11px', color: T.muted, letterSpacing: '0.06em', borderRadius: '4px', fontWeight: 500, cursor: 'pointer', fontFamily: FONT_SANS, transition: 'opacity 150ms, border-color 150ms' }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = 'rgba(232,232,232,0.3)')}
              onMouseLeave={e => (e.currentTarget.style.borderColor = T.border2)}>
              ← Back
            </button>
          </div>
        </div>

        {/* Goals */}
            {/* Add Goal form */}
            <div style={{ marginBottom: '40px', border: `1px solid rgba(255,255,255,0.09)`, borderRadius: '6px', background: 'rgba(18,16,14,0.55)', backdropFilter: 'blur(16px) saturate(1.4)', WebkitBackdropFilter: 'blur(16px) saturate(1.4)', overflow: 'hidden' }}>
              <div style={{ padding: '18px 18px 14px' }}>
                <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.22em', fontWeight: 700, color: T.muted, fontFamily: FONT_MONO, marginBottom: '14px' }}>New Goal</div>
                <input type="text" value={newGoalText} onChange={e => setNewGoalText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && newGoalText.trim()) handleAddGoal(); }}
                  placeholder="What do you want to achieve?"
                  style={{ display: 'block', width: '100%', background: 'rgba(255,255,255,0.04)', border: `1px solid rgba(255,255,255,0.09)`, borderRadius: '6px', padding: '11px 14px', fontSize: '14px', color: T.text, fontFamily: FONT_SANS, outline: 'none', boxSizing: 'border-box' as const, marginBottom: '10px', transition: 'border-color 180ms' }}
                  onFocus={e => (e.currentTarget.style.borderColor = T.cardBorderFocus)}
                  onBlur={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.09)')} />
                <textarea value={newGoalNotes} onChange={e => setNewGoalNotes(e.target.value)}
                  placeholder="Notes, context, links..."
                  rows={2}
                  style={{ display: 'block', width: '100%', background: 'rgba(255,255,255,0.04)', border: `1px solid rgba(255,255,255,0.09)`, borderRadius: '6px', padding: '10px 14px', fontSize: '13px', color: 'rgba(232,232,232,0.75)', fontFamily: FONT_SANS, outline: 'none', resize: 'vertical', boxSizing: 'border-box' as const, marginBottom: '14px', lineHeight: 1.55, transition: 'border-color 180ms' }}
                  onFocus={e => (e.currentTarget.style.borderColor = T.cardBorderFocus)}
                  onBlur={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.09)')} />
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {(['today', 'weekly', 'monthly', 'yearly'] as const).map(p => (
                    <button key={p} onClick={() => setNewGoalPeriod(p)}
                      style={{
                        background: newGoalPeriod === p ? 'rgba(232,184,56,0.15)' : 'rgba(255,255,255,0.04)',
                        border: newGoalPeriod === p ? '1px solid rgba(232,184,56,0.4)' : `1px solid ${T.border2}`,
                        borderRadius: '4px', padding: '6px 13px',
                        fontSize: '10px', fontWeight: 600, letterSpacing: '0.06em',
                        color: newGoalPeriod === p ? '#E8A838' : T.muted,
                        cursor: 'pointer', fontFamily: FONT_MONO, textTransform: 'uppercase' as const,
                        transition: 'all 150ms',
                      }}>
                      {p === 'today' ? 'Today' : p === 'weekly' ? 'This Week' : p === 'monthly' ? 'This Month' : 'This Year'}
                    </button>
                  ))}
                  <div style={{ flex: 1 }} />
                  <button onClick={handleAddGoal}
                    style={{ padding: '7px 18px', background: newGoalText.trim() ? T.accent : T.border2, color: newGoalText.trim() ? T.accentText : T.muted, border: 'none', borderRadius: '4px', fontSize: '10px', fontWeight: 700, letterSpacing: '0.08em', cursor: newGoalText.trim() ? 'pointer' : 'default', fontFamily: FONT_SANS, textTransform: 'uppercase' as const, transition: 'all 150ms' }}>
                    + Add
                  </button>
                </div>
              </div>
            </div>

            {sections.map(({ key, label, values, setter }) => (
              <CategorySection
                key={key}
                label={label}
                values={values}
                setter={setter}
                expanded={expanded}
                setExpanded={setExpanded}
                gridCards={viewMode === 'grid'}
                category={key}
                onMoveGoal={handleMoveGoal}
              />
            ))}

        {/* Divider */}
        <div style={{ height: '1px', background: T.border, marginBottom: '28px', marginTop: '8px' }} />

        {/* Save */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '52px' }}>
          <button onClick={handleSave}
            style={{ padding: '12px 28px', background: T.accent, color: T.accentText, border: 'none', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', borderRadius: '4px', cursor: 'pointer', fontFamily: FONT_SANS }}>
            Save changes
          </button>
          <span style={{ fontSize: '12px', color: T.muted, opacity: savedVisible ? 1 : 0, transition: 'opacity 0.4s', letterSpacing: '0.06em' }}>
            ✓ Saved
          </span>
        </div>

      </div>
    </div>
  );
}
