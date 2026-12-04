import { Link } from 'react-router-dom';
import { Logo } from '../brand/Mark';

export function NotFound() {
  return (
    <main className="mk-empty-page">
      <Link to="/" aria-label="mark-it ai home"><Logo size={22} /></Link>
      <h1 className="mk-serif-h">This page isn’t here.</h1>
      <p>It may have moved, or the link may be wrong.</p>
      <Link className="mk-btn" to="/">Back to Alfie</Link>
    </main>
  );
}
