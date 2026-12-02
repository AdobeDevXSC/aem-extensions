/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { Link } from 'react-router-dom';
import { getAemConfig, imageUrl } from '../api/aemHeadlessClient';
import { getProject } from '../settings';
import './Footer.css';

// A link inside the app goes through the router; anything else opens in a new tab
function FooterLink({ label, url }) {
  return url.startsWith('/')
    ? <Link to={url}>{label}</Link>
    : <a href={url} target="_blank" rel="noreferrer">{label}</a>;
}

// The site footer, from the Footer content fragment of the configuration
function Footer({ footer }) {
  const logo = imageUrl(footer.image);
  const links = (footer.links || []).filter((link) => link?.label && link?.url);

  return (
    <>
      <div className="footer-xf">
        {logo && <div className="image"><img src={logo} alt="WKND logo" width={180} /></div>}
        {links.length > 0 && (
          <ul className="footer-links">
            {links.map((link) => <li key={`${link.label}-${link.url}`}><FooterLink {...link} /></li>)}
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
