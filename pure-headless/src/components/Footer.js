/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { Link } from 'react-router-dom';
import { getAemConfig, imageUrl } from '../api/aemHeadlessClient';
import { useNavigation } from '../api/usePersistedQueries';
import { getProject } from '../settings';
import { linkManager } from '../utils/path';
import './Footer.css';

// The site footer, like the header: the logo and the copyright come from the configuration,
// and the links are the ones of the header's navigation
function Footer({ config }) {
  const { navigation } = useNavigation();
  const links = navigation && Object.keys(navigation)
    .sort((a, b) => parseInt(a.slice(3), 10) - parseInt(b.slice(3), 10))
    .map((position) => navigation[position]);
  const logo = imageUrl(config.siteLogo);

  return (
    <>
      <div className="footer-xf">
        {logo && <div className="image"><img src={logo} alt="WKND logo" width={180} /></div>}
        {links?.length > 0 && (
          <ul className="footer-links">
            {links.map(({ name, path }) => <li key={path}><Link to={linkManager(path, config)}>{name}</Link></li>)}
          </ul>
        )}
        {config.copyright && (
          <>
            <hr />
            <p className="copyright">{config.copyright}</p>
          </>
        )}
      </div>
      <div className="version">
        <span>version 1.0</span>
        <span>{getAemConfig().aemHost}</span>
        <span>{getProject()}</span>
        <span>
          <a href={`https://experience.adobe.com/#/aem/editor/canvas/${window.location.host}${window.location.pathname}${window.location.hash}`} target="_blank" rel="noreferrer">Open in Editor</a>
        </span>
      </div>
    </>
  );
}

export default Footer;
