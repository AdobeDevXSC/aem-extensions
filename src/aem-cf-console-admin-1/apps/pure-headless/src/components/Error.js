/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import './Error.css';

function Error({ errorMessage }) {
  const inFrame = window.location !== window.parent.location;

  return (
    <div className={'main-body error' + (inFrame ? ' iframe' : '')}>
      <div className="alert" role="alert">
        <pre>{errorMessage}</pre>
        <div className="controls">
          <button className="button" onClick={() => window.location.reload()}>Try again</button>
          <a href="../?settings" className="button">Configure Settings</a>
        </div>
      </div>
    </div>
  );
}

export default Error;
