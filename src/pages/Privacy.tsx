import { Link } from 'react-router-dom';
import { Logo } from '../brand/Mark';

/** Plain account of what this preview actually does with data. Update before launch. */
export default function Privacy() {
  return (
    <div className="mk-account">
      <header className="mk-account__top">
        <Link to="/" aria-label="mark-it ai home"><Logo size={20} /></Link>
        <Link to="/" className="mk-link">Back to Alfie</Link>
      </header>
      <main className="mk-account__main mk-legal">
        <h1 className="mk-serif-h">Privacy in this preview</h1>
        <p>mark-it ai is in preview. This page describes what the preview does today. A full privacy policy and retention policy will be published before launch.</p>
        <h2>Your conversations</h2>
        <p>Your questions and Alfie’s answers are stored in this browser so you can come back to them. You can delete them at any time from Account and usage.</p>
        <h2>When Alfie is live</h2>
        <p>Your question is sent to our server and to the AI model provider to produce an answer. We record operational information, such as request counts, response time and token usage, to run the service and enforce allowances. We do not put conversation content, your financial assumptions or uploaded files into analytics.</p>
        <h2>Improving Alfie</h2>
        <p>Sharing conversations to help improve Alfie is off by default. You can change it in Account and usage.</p>
        <h2>Professional judgment</h2>
        <p>Alfie’s research and models support your decisions. They do not guarantee business outcomes.</p>
      </main>
    </div>
  );
}
