/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { Link } from 'react-router-dom';
import { getAemConfig, imageUrl } from '../api/aemHeadlessClient';
import { useFooterLinks } from '../api/usePersistedQueries';
import { getProject } from '../settings';
import { linkManager } from '../utils/path';
import './Footer.css';

// The site footer: the logo and copyright of the Footer content fragment of the configuration,
// and the links to the screens that have a position in the footer
function Footer({ footer, config }) {
  const { links } = useFooterLinks();
  const logo = imageUrl(footer.image);

  return (
    <>
      <div className="footer-xf">
        {logo && <div className="image"><img src={logo} alt="WKND logo" width={180} /></div>}
        {links?.length > 0 && (
          <ul className="footer-links">
            {links.map(({ name, path }) => <li key={path}><Link to={linkManager(path, config)}>{name}</Link></li>)}
          </ul>
        )}
        {footer.copyright && (
          <>
            <hr />
            <p className="copyright">{footer.copyright}</p>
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
