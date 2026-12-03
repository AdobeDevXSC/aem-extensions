/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useEffect, useState } from 'react';
import { useResponses } from '../api/responseLog';
import { ArticleGQL, AuthorGQL, ArticlesByAuthorGQL, ConfigurationGQL, NavigationGQL, ScreenGQL } from '../api/queries';
import './Flyout.css';

// A block of code with a label and a button that copies it
function CodeBlock({ label, code }) {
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
    <div className="code-block">
      <div className="code-header">
        <span>{label}</span>
        <button type="button" className="copy" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <pre>{code}</pre>
    </div>
  );
}

// Shows each persisted query of the current page next to its response
function Flyout({ show, onClose }) {
  const responses = useResponses();

  useEffect(() => {
    if (!show) return undefined;
    const onKeyDown = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [show, onClose]);

  const json = (value) => (value === undefined ? 'No response recorded yet.' : JSON.stringify(value, null, 2));
  const queries = [
    ['Screen', ScreenGQL, responses.screen],
    ['Navigation', NavigationGQL, responses.navigation],
    ['Configuration', ConfigurationGQL, responses.configuration],
    ...(responses.article ? [['Article', ArticleGQL, responses.article]] : []),
    ...(responses.author ? [['Contributor', AuthorGQL, responses.author]] : []),
    ...(responses.authorArticles ? [['Contributor articles', ArticlesByAuthorGQL, responses.authorArticles]] : []),
  ];

  return (
    <>
      {show && <div className="fly-out-backdrop" onClick={onClose} />}
      <aside className="fly-out-gql" id="flyout" data-expanded={show} aria-hidden={!show} aria-label="GraphQL requests and responses">
        <div className="fly-out-top">
          <span className="fly-out-title">GraphQL</span>
          <button type="button" className="close" aria-label="Close" onClick={onClose}></button>
        </div>
        <div className="fly-out-body">
          {queries.map(([name, query, response]) => (
            <section key={name} className="query">
              <h3>{name}</h3>
              <div className="query-panes">
                <CodeBlock label="Request" code={query} />
                <CodeBlock label="Response" code={json(response)} />
              </div>
            </section>
          ))}
        </div>
      </aside>
    </>
  );
}

export default Flyout;
