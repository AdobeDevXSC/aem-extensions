/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import Error from './Error';
import { addAemHost, getAemConfig } from '../api/aemHeadlessClient';
import { usePageRef } from '../api/usePersistedQueries';
import { getProject } from '../settings';
import './Footer.css';

const walk = [':items', 'root', ':items', 'container', ':items', 'container', ':items'];

function Footer({ config }) {
  const { json: footer, error } = usePageRef(config, walk);

  if (error) return <Error errorMessage={error} />;

  return (
    <>
      <div className="footer-xf">
        {footer && (
          <>
            <div className="image"><img src={addAemHost(footer.image?.src)} alt={footer.image?.alt} width={180} height={168} /></div>
            <hr />
            <p dangerouslySetInnerHTML={{ __html: footer.text?.text }} />
          </>
        )}
      </div>
      <div className="version">
        <span>version 1.0</span>
        <span>{getAemConfig().aemHost}</span>
        <span>{getProject()}</span>
        <span>
          <a href={`https://experience.adobe.com/#/aem/editor/canvas/${window.location.host}${window.location.hash.slice(1)}`} target="_blank" rel="noreferrer">Open in Editor</a>
        </span>
      </div>
    </>
  );
}

export default Footer;
