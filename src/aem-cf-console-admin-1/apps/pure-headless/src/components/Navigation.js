/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Image from './Image';
import Flyout from './Flyout';
import Error from './Error';
import { useNavigation } from '../api/usePersistedQueries';
import { linkManager } from '../utils/path';
import './Navigation.css';

const POSITIONS = ['pos1', 'pos2', 'pos3', 'pos4'];

function Navigation({ className, config }) {
  const { navigation, error } = useNavigation();
  const [expanded, setExpanded] = useState(false);
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const navbar = useRef(null);

  // Hides the navigation bar while scrolling down and shows it again when scrolling up
  useEffect(() => {
    let previous = window.pageYOffset;
    const onScroll = () => {
      const current = window.pageYOffset;
      if (navbar.current) navbar.current.style.top = previous > current ? '0' : '-80px';
      previous = current;
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (error) return <Error errorMessage={error} />;

  const toggle = () => {
    document.body.style.overflowY = expanded ? '' : 'hidden';
    setExpanded(!expanded);
  };

  return (
    <>
      <nav id="navbar" ref={navbar} data-expanded={expanded}>
        <div className="nav-hamburger" onClick={toggle}>
          <div className="nav-hamburger-icon"></div>
        </div>
        <div className="nav-brand">
          <Link to="/"><Image alt="logo" asset={config.siteLogo} width={108} height={56} /></Link>
        </div>
        <div className="nav-sections">
          {navigation && (
            <ul>
              {POSITIONS.map((position) => {
                const { name = '', path } = navigation[position] || {};
                return (
                  <li key={position}>
                    <Link to={path ? linkManager(path, config) : '#'} className={`navItem ${className}`} name={name}>{name}</Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="nav-tools">
          <button className="button view-gql" aria-expanded="false" aria-controls="flyout" onClick={() => setFlyoutOpen(true)}>View GraphQL</button>
        </div>
      </nav>
      <Flyout show={flyoutOpen} onClose={() => setFlyoutOpen(false)} />
    </>
  );
}

export default Navigation;
