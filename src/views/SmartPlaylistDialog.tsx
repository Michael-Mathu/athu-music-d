import { useMemo, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { IconButton } from '../components/Controls';
import { Icon } from '../components/Icon';
import type { SmartPlaylistRule, Track } from '../types/library';
import { plural } from '../lib/format';

interface SmartPlaylistDialogProps {
  open: boolean;
  onClose: () => void;
  tracks: Track[];
  onCreate: (name: string, trackIds: number[]) => void;
}

const FIELDS: { value: SmartPlaylistRule['field']; label: string }[] = [
  { value: 'title', label: 'Title' },
  { value: 'artist', label: 'Artist' },
  { value: 'album', label: 'Album' },
  { value: 'duration', label: 'Length (sec)' },
  { value: 'date_modified', label: 'Added (days ago)' },
];

const TEXT_OPS: { value: SmartPlaylistRule['operator']; label: string }[] = [
  { value: 'contains', label: 'contains' },
  { value: 'equals', label: 'is' },
  { value: 'starts_with', label: 'starts with' },
];
const NUM_OPS: { value: SmartPlaylistRule['operator']; label: string }[] = [
  { value: 'greater', label: 'more than' },
  { value: 'less', label: 'less than' },
  { value: 'equals', label: 'exactly' },
];

const isNumeric = (f: SmartPlaylistRule['field']) => f === 'duration' || f === 'date_modified';

export function matchesRule(track: Track, rule: SmartPlaylistRule): boolean {
  if (rule.value === '' || rule.value === undefined) return true;
  if (isNumeric(rule.field)) {
    const target = Number(rule.value);
    if (!Number.isFinite(target)) return true;
    const actual =
      rule.field === 'duration' ? track.duration : (Date.now() / 1000 - track.date_modified) / 86400; // days ago
    if (rule.operator === 'greater') return actual > target;
    if (rule.operator === 'less') return actual < target;
    return Math.round(actual) === Math.round(target);
  }
  const actual = String(track[rule.field] ?? '').toLowerCase();
  const target = String(rule.value).toLowerCase().trim();
  if (rule.operator === 'equals') return actual === target;
  if (rule.operator === 'starts_with') return actual.startsWith(target);
  return actual.includes(target);
}

export function SmartPlaylistDialog({ open, onClose, tracks, onCreate }: SmartPlaylistDialogProps) {
  const [name, setName] = useState('');
  const [matchAll, setMatchAll] = useState(true);
  const [limit, setLimit] = useState('');
  const [rules, setRules] = useState<SmartPlaylistRule[]>([{ field: 'artist', operator: 'contains', value: '' }]);

  const matching = useMemo(() => {
    const active = rules.filter((r) => r.value !== '');
    if (active.length === 0) return [];
    const list = tracks.filter((t) => (matchAll ? active.every((r) => matchesRule(t, r)) : active.some((r) => matchesRule(t, r))));
    const n = parseInt(limit, 10);
    return Number.isFinite(n) && n > 0 ? list.slice(0, n) : list;
  }, [tracks, rules, matchAll, limit]);

  const update = (i: number, patch: Partial<SmartPlaylistRule>) =>
    setRules((prev) =>
      prev.map((r, idx) => {
        if (idx !== i) return r;
        const next = { ...r, ...patch };
        if (patch.field && isNumeric(patch.field) !== isNumeric(r.field)) {
          next.operator = isNumeric(patch.field) ? 'greater' : 'contains';
          next.value = '';
        }
        return next;
      }),
    );

  const reset = () => {
    setName('');
    setLimit('');
    setMatchAll(true);
    setRules([{ field: 'artist', operator: 'contains', value: '' }]);
  };

  const create = () => {
    if (!name.trim() || matching.length === 0) return;
    onCreate(name.trim(), matching.map((t) => t.id));
    reset();
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} label="New Smart Playlist" width={600}>
      <div className="dialog-icon">
        <Icon name="sparkles" size={24} />
      </div>
      <div className="dialog-title">New Smart Playlist</div>
      <p className="dialog-desc">Build a playlist automatically from rules. Matching songs are added when you create it.</p>

      <label className="field-label" htmlFor="sp-name">
        Name
      </label>
      <label className="field lg" style={{ marginBottom: 18 }}>
        <input id="sp-name" data-autofocus value={name} placeholder="e.g. Quick Hits" onChange={(e) => setName(e.target.value)} />
      </label>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span className="field-label" style={{ margin: 0 }}>
          Match
        </span>
        <select className="select" value={matchAll ? 'all' : 'any'} onChange={(e) => setMatchAll(e.target.value === 'all')} style={{ height: 30 }}>
          <option value="all">all</option>
          <option value="any">any</option>
        </select>
        <span className="field-label" style={{ margin: 0 }}>
          of the following rules
        </span>
      </div>

      {rules.map((rule, i) => {
        const ops = isNumeric(rule.field) ? NUM_OPS : TEXT_OPS;
        return (
          <div className="rule-row" key={i}>
            <select className="select" value={rule.field} onChange={(e) => update(i, { field: e.target.value as SmartPlaylistRule['field'] })}>
              {FIELDS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <select className="select" value={rule.operator} onChange={(e) => update(i, { operator: e.target.value as SmartPlaylistRule['operator'] })}>
              {ops.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <label className="field">
              <input
                value={rule.value}
                inputMode={isNumeric(rule.field) ? 'numeric' : 'text'}
                placeholder={isNumeric(rule.field) ? '0' : 'Value'}
                onChange={(e) => update(i, { value: isNumeric(rule.field) ? e.target.value.replace(/[^\d.]/g, '') : e.target.value })}
              />
            </label>
            <IconButton
              icon="close"
              label="Remove rule"
              size="sm"
              iconSize={14}
              noTip
              disabled={rules.length === 1}
              onClick={() => setRules((prev) => prev.filter((_, idx) => idx !== i))}
            />
          </div>
        );
      })}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
        <button type="button" className="btn btn-plain" onClick={() => setRules((p) => [...p, { field: 'title', operator: 'contains', value: '' }])}>
          <Icon name="plus" size={15} /> Add Rule
        </button>
        <span className="spacer" />
        <span className="field-label" style={{ margin: 0 }}>
          Limit to
        </span>
        <label className="field" style={{ width: 84, height: 30 }}>
          <input value={limit} placeholder="∞" inputMode="numeric" onChange={(e) => setLimit(e.target.value.replace(/\D/g, ''))} />
        </label>
        <span className="field-label" style={{ margin: 0 }}>
          songs
        </span>
      </div>

      <div className="rule-preview">
        {rules.some((r) => r.value !== '') ? `${plural(matching.length, 'song')} match` : 'Add a value to see matching songs'}
      </div>

      <div className="dialog-actions">
        <button type="button" className="btn btn-gray" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-filled" disabled={!name.trim() || matching.length === 0} onClick={create}>
          Create Playlist
        </button>
      </div>
    </Dialog>
  );
}
