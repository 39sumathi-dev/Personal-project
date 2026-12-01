import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { JournalEntry, JournalMood } from '@/types';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { formatDisplayDate, todayKey } from '@/utils/date';
import { cn } from '@/utils/helpers';

const MOODS: Array<{ id: JournalMood; label: string }> = [
  { id: 'energized', label: 'Energized' },
  { id: 'focused', label: 'Focused' },
  { id: 'calm', label: 'Calm' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'tired', label: 'Tired' },
  { id: 'stressed', label: 'Stressed' },
];

export const JournalPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const journalEntries = useAppStore((s) => s.journalEntries);
  const settings = useAppStore((s) => s.settings);
  const createJournalEntry = useAppStore((s) => s.createJournalEntry);
  const updateJournalEntry = useAppStore((s) => s.updateJournalEntry);
  const deleteJournalEntry = useAppStore((s) => s.deleteJournalEntry);
  const addToast = useAppStore((s) => s.addToast);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    journalEntries[0]?.id || null
  );
  const [isComposingNew, setIsComposingNew] = useState(
    journalEntries.length === 0
  );
  const [previewMarkdown, setPreviewMarkdown] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<JournalEntry | null>(null);

  // Form fields
  const [date, setDate] = useState(todayKey());
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<JournalMood | ''>('focused');
  const [highlightsText, setHighlightsText] = useState('');
  const [challenges, setChallenges] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      startNewEntry();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...journalEntries]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((e) => {
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          e.challenges.toLowerCase().includes(q) ||
          e.lessonsLearned.toLowerCase().includes(q) ||
          e.highlights.some((h) => h.toLowerCase().includes(q))
        );
      });
  }, [journalEntries, searchQuery]);

  const activeEntry = useMemo(
    () =>
      !isComposingNew
        ? journalEntries.find((e) => e.id === selectedId) || null
        : null,
    [journalEntries, selectedId, isComposingNew]
  );

  useEffect(() => {
    if (activeEntry) {
      setDate(activeEntry.date);
      setTitle(activeEntry.title);
      setContent(activeEntry.content);
      setMood(activeEntry.mood || '');
      setHighlightsText(activeEntry.highlights.join('\n'));
      setChallenges(activeEntry.challenges);
      setLessonsLearned(activeEntry.lessonsLearned);
      setError('');
    }
  }, [activeEntry]);

  const startNewEntry = () => {
    setIsComposingNew(true);
    setSelectedId(null);
    setDate(todayKey());
    setTitle('');
    setContent('');
    setMood('focused');
    setHighlightsText('');
    setChallenges('');
    setLessonsLearned('');
    setPreviewMarkdown(false);
    setError('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Entry title is required.');
      return;
    }
    const highlights = highlightsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (activeEntry) {
      updateJournalEntry(activeEntry.id, {
        date,
        title: title.trim(),
        content,
        mood: mood || undefined,
        highlights,
        challenges,
        lessonsLearned,
      });
      addToast({ type: 'success', title: 'Journal entry updated' });
    } else {
      const created = createJournalEntry({
        date,
        title: title.trim(),
        content,
        mood: mood || undefined,
        highlights,
        challenges,
        lessonsLearned,
      });
      setIsComposingNew(false);
      setSelectedId(created.id);
      addToast({ type: 'success', title: 'Journal entry saved' });
    }
  };

  const renderSimpleMarkdown = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (line.startsWith('### ')) {
        return (
          <h4 key={i} className="text-sm font-semibold text-content-primary mt-3">
            {line.slice(4)}
          </h4>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <h3 key={i} className="text-base font-semibold text-content-primary mt-3">
            {line.slice(3)}
          </h3>
        );
      }
      if (line.startsWith('# ')) {
        return (
          <h2 key={i} className="text-lg font-semibold text-content-primary mt-3">
            {line.slice(2)}
          </h2>
        );
      }
      if (line.startsWith('- ') || line.startsWith('* ')) {
        return (
          <li key={i} className="ml-4 list-disc text-sm text-content-secondary">
            {line.slice(2)}
          </li>
        );
      }
      if (!line.trim()) return <div key={i} className="h-2" />;
      return (
        <p key={i} className="text-sm text-content-secondary leading-relaxed">
          {line}
        </p>
      );
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-content-primary">
            Daily Journal
          </h2>
          <p className="text-xs text-content-secondary">
            Capture daily reflections, highlights, obstacles, and lessons locally.
          </p>
        </div>
        <button
          type="button"
          onClick={startNewEntry}
          className="pos-btn-primary text-xs self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" /> New Entry
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Past Entries List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-content-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search past journal entries..."
              className="pos-input pl-9 text-xs"
            />
          </div>

          {filteredEntries.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No journal entries"
              description="Write your first daily reflection using the editor."
            />
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredEntries.map((entry) => {
                const selected = !isComposingNew && entry.id === activeEntry?.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setIsComposingNew(false);
                      setSelectedId(entry.id);
                    }}
                    className={cn(
                      'w-full text-left pos-card p-3.5 transition-all hover:border-border-strong',
                      selected && 'border-accent ring-1 ring-accent/30'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-content-muted">
                      <span>{formatDisplayDate(entry.date, settings.dateFormat)}</span>
                      {entry.mood && (
                        <span className="capitalize rounded bg-surface-2 px-1.5 py-0.5 text-[10px]">
                          {entry.mood}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-medium text-content-primary truncate">
                      {entry.title}
                    </div>
                    {entry.content && (
                      <p className="mt-1 text-xs text-content-secondary line-clamp-2">
                        {entry.content}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Editor / Reader */}
        <form onSubmit={handleSave} className="lg:col-span-8 pos-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <h3 className="text-sm font-semibold text-content-primary">
              {activeEntry ? 'Edit Journal Entry' : 'New Journal Entry'}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewMarkdown((v) => !v)}
                className="pos-btn-ghost text-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                {previewMarkdown ? 'Edit Markdown' : 'Preview'}
              </button>
              {activeEntry && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(activeEntry)}
                  className="pos-btn-ghost text-xs text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="pos-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Headline for today..."
                className="pos-input"
              />
              {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-content-secondary">
              Mood (Optional)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMood(mood === m.id ? '' : m.id)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                    mood === m.id
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border-subtle bg-surface-2 text-content-secondary hover:text-content-primary'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Entry (Markdown supported: # headings, - lists)
            </label>
            {previewMarkdown ? (
              <div className="min-h-[160px] rounded-lg border border-border-subtle bg-surface-2/40 p-3.5">
                {content.trim() ? (
                  renderSimpleMarkdown(content)
                ) : (
                  <p className="text-xs text-content-muted">Nothing written yet.</p>
                )}
              </div>
            ) : (
              <textarea
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write freely about how today unfolded..."
                className="pos-input resize-y font-sans"
              />
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Daily Highlights (one per line)
              </label>
              <textarea
                rows={3}
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                placeholder="- Shipped API audit&#10;- 45m workout"
                className="pos-input resize-y"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Challenges
              </label>
              <textarea
                rows={3}
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
                placeholder="What created friction today?"
                className="pos-input resize-y"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Lessons Learned
            </label>
            <textarea
              rows={2}
              value={lessonsLearned}
              onChange={(e) => setLessonsLearned(e.target.value)}
              placeholder="Key takeaway to carry forward..."
              className="pos-input resize-y"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" className="pos-btn-primary">
              {activeEntry ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) {
            deleteJournalEntry(confirmDelete.id);
            setIsComposingNew(true);
            setSelectedId(null);
            addToast({ type: 'info', title: 'Journal entry deleted' });
          }
        }}
        title="Delete Journal Entry"
        description={`Delete "${confirmDelete?.title}"?`}
        confirmLabel="Delete Entry"
      />
    </div>
  );
};
