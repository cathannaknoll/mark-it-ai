import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Mark } from '../../brand/Mark';
import { conversations, type Conversation } from '../../lib/conversations';
import { getAllowance } from '../../lib/api';
import type { Allowance } from '../../../shared/answer';

interface Props {
  activeId?: string;
  collapsed: boolean;
  onToggle: () => void;
  onClose: () => void;
  onChanged: () => void;
}

/**
 * Workspace navigation. Only destinations that work are shown: new
 * conversation, history, saved conversations and account. Projects, research
 * library and strategies arrive when they are built (brief section 16).
 */
export function Sidebar({ activeId, collapsed, onToggle, onClose, onChanged }: Props) {
  const nav = useNavigate();
  const [list, setList] = useState<Conversation[]>(() => conversations.list());
  const [filter, setFilter] = useState<'all' | 'saved'>('all');
  const [allowance, setAllowance] = useState<Allowance | null>(null);

  useEffect(() => {
    setList(conversations.list());
  }, [activeId]);
  useEffect(() => {
    getAllowance().then(setAllowance);
  }, []);

  const refresh = () => {
    setList(conversations.list());
    onChanged();
  };
  const shown = filter === 'saved' ? list.filter((c) => c.saved) : list;

  return (
    <>
      <div className="mk-scrim" onClick={onClose} aria-hidden="true" />
      <aside className="mk-side" aria-label="Workspace">
        <div className="mk-side__head">
          <Link to="/" className="mk-side__brand" aria-label="mark-it ai home">
            <Mark size={22} title={null} />
            {!collapsed && <span className="mk-wordmark mk-wordmark--sm">mark-it<span className="mk-wordmark__ai"> ai</span></span>}
          </Link>
          <button type="button" className="mk-icon-btn mk-side__collapse" onClick={onToggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></svg>
          </button>
          <button type="button" className="mk-icon-btn mk-side__close" onClick={onClose} aria-label="Close navigation">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <button type="button" className="mk-side__new" onClick={() => nav('/app')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          {!collapsed && 'New conversation'}
        </button>

        {!collapsed && (
          <>
            <div className="mk-side__tabs" role="tablist" aria-label="Conversations">
              <button role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>Conversations</button>
              <button role="tab" aria-selected={filter === 'saved'} className={filter === 'saved' ? 'is-on' : ''} onClick={() => setFilter('saved')}>Saved</button>
            </div>
            <nav className="mk-side__list" aria-label={filter === 'saved' ? 'Saved conversations' : 'Conversation history'}>
              {shown.length === 0 && (
                <p className="mk-side__empty">{filter === 'saved' ? 'Save a conversation to keep it here.' : 'Your conversations will show up here.'}</p>
              )}
              {shown.map((c) => (
                <div key={c.id} className={`mk-side__item${c.id === activeId ? ' is-active' : ''}`}>
                  <NavLink to={`/app/${c.id}`} className="mk-side__link">{c.title}</NavLink>
                  <button
                    type="button"
                    className={`mk-icon-btn mk-side__star${c.saved ? ' is-on' : ''}`}
                    aria-label={c.saved ? `Unsave ${c.title}` : `Save ${c.title}`}
                    aria-pressed={!!c.saved}
                    onClick={() => {
                      conversations.save({ ...c, saved: !c.saved });
                      refresh();
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill={c.saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
                  </button>
                  <button
                    type="button"
                    className="mk-icon-btn mk-side__del"
                    aria-label={`Delete ${c.title}`}
                    onClick={() => {
                      conversations.remove(c.id);
                      refresh();
                      if (c.id === activeId) nav('/app');
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
                  </button>
                </div>
              ))}
            </nav>
          </>
        )}

        <Link to="/account" className="mk-side__account">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
          {!collapsed && (
            <span>
              Account and usage
              <span className="mk-side__usage">
                {allowance
                  ? allowance.requestsLimit !== null
                    ? `${allowance.requestsUsed} of ${allowance.requestsLimit} requests this month`
                    : `${allowance.requestsUsed} requests this month`
                  : 'Preview · no account needed'}
              </span>
            </span>
          )}
        </Link>
      </aside>
    </>
  );
}
