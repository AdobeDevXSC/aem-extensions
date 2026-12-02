/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useEffect, useState } from 'react';
import { useResponses } from '../api/responseLog';
import { ConfigurationGQL, NavigationGQL, ScreenGQL } from '../api/queries';
import './Flyout.css';

const TABS = [
  ['response', 'Response'],
  ['payload', 'Request'],
];

// A collapsible block of code with a button that copies it
function CodeBlock({ title, code }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
  };

  return (
    <details className="code-block" open>
      <summary>{title}</summary>
      <button type="button" className="copy" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      <pre>{code}</pre>
    </details>
  );
}

// Shows the persisted queries and the responses of the current page
function Flyout({ show, onClose }) {
  const [view, setView] = useState('response');
  const responses = useResponses();

  useEffect(() => {
    if (!show) return undefined;
    const onKeyDown = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [show, onClose]);

  const json = (value) => (value === undefined ? 'No response recorded yet.' : JSON.stringify(value, null, 2));

  return (
    <>
      {show && <div className="fly-out-backdrop" onClick={onClose} />}
      <aside className="fly-out-gql" id="flyout" data-expanded={show} aria-hidden={!show} aria-label="GraphQL requests and responses">
        <div className="fly-out-top">
          <span className="fly-out-title">GraphQL</span>
          <div className="button-group" role="tablist">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                className={'tab' + (view === id ? ' selected' : '')}
                onClick={() => setView(id)}>{label}</button>
            ))}
          </div>
          <button type="button" className="close" aria-label="Close" onClick={onClose}></button>
        </div>
        <div className="fly-out-body">
          {view === 'payload' ? (
            <section id="payload" className="payload content">
              <CodeBlock title="Screen" code={ScreenGQL} />
              <CodeBlock title="Navigation" code={NavigationGQL} />
              <CodeBlock title="Configuration" code={ConfigurationGQL} />
            </section>
          ) : (
            <section id="response" className="response content">
              <CodeBlock title="Screen" code={json(responses.screen)} />
              <CodeBlock title="Navigation" code={json(responses.navigation)} />
            </section>
          )}
        </div>
      </aside>
    </>
  );
}

export default Flyout;
