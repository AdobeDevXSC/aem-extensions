/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import Navigation from './Navigation';
import ModelManager from './ModelManager';
import Image from './Image';
import Delayed from './Delayed';
import { bannerImageSizes } from '../utils/imageSizes';
import './Header.css';

function Header({ content, config, className }) {
  const teaser = content.teaser && {
    ...content.teaser,
    _path: content.teaser._path || (!content.banner ? content._path.replace('header', 'hero') : undefined),
  };

  return (
    <header className={`home-${content.teaser ? 'hero' : 'article'} ${className}`} role="banner">
      <Delayed><Navigation className={content.navigationColor} config={config} /></Delayed>
      {teaser && <ModelManager content={teaser} config={config} />}
      {content.banner && !content.teaser &&
        <Image asset={content.banner} alt="Banner Image" imageSizes={bannerImageSizes} height={400} />}
    </header>
  );
}

export default Header;
