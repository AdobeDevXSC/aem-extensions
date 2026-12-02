/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useState } from 'react';
import { useResponses } from '../api/responseLog';
import { ConfigurationGQL, NavigationGQL, ScreenGQL } from '../api/queries';
import './Flyout.css';

// Shows the persisted queries and the responses of the current page
function Flyout({ show, onClose }) {
  const [view, setView] = useState('response');
  const responses = useResponses();

  return (
    <div className="fly-out-gql payload" id="flyout" aria-expanded={show}>
      <div className="button-group">
        <button type="button" onClick={() => setView('response')} className={'button tab' + (view === 'response' ? ' selected' : '')}>Show Response</button>
        <button type="button" onClick={() => setView('payload')} className={'button tab' + (view === 'payload' ? ' selected' : '')}>Show Request</button>
        <div className="tab" onClick={onClose}>
          <div className="flyout-icon"></div>
        </div>
      </div>
      <section id="payload" className="payload content" style={{ display: view === 'payload' ? 'unset' : 'none' }}>
        <fieldset className="code-block">
          <legend>Screen</legend>
          <pre>{ScreenGQL}</pre>
        </fieldset>
        <fieldset className="code-block">
          <legend>Navigation</legend>
          <pre>{NavigationGQL}</pre>
        </fieldset>
        <fieldset className="code-block">
          <legend>Configuration</legend>
          <pre>{ConfigurationGQL}</pre>
        </fieldset>
      </section>
      <section id="response" className="response content" style={{ display: view === 'response' ? 'unset' : 'none' }}>
        <fieldset className="code-block">
          <legend>Screen</legend>
          <pre>{JSON.stringify(responses.screen, null, 1)}</pre>
        </fieldset>
        <fieldset className="code-block">
          <legend>Navigation</legend>
          <pre>{JSON.stringify(responses.navigation, null, 1)}</pre>
        </fieldset>
      </section>
    </div>
  );
}

export default Flyout;
