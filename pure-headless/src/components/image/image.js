/*
Copyright 2023 Adobe
All Rights Reserved.
NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/

import React, { useContext } from 'react';
import PropTypes from 'prop-types';
import { AppContext } from '../../utils/context';

import './image.css';
import { srcSet, sizes } from '../../utils/responsive-image';

// Like react-app and next-js, images are always served from the Publish host.
const imageUrl = (context, asset) => {
  const host = context.serviceURL.replace(/\/$/, '');
  if (asset._path) return host + asset._path;
  if (asset._dynamicUrl) return host + asset._dynamicUrl;
  return asset._publishUrl || asset._authorUrl?.replace('://author-', '://publish-');
};

const Image = ({ asset, alt = 'WKND image', imageProps='', width, height, imageSizes }) => {
  const context = useContext(AppContext);

  if(!asset) return (
    <picture>
      <img src={context.brokenImage} alt='broken image' />
    </picture>
  );

  width = width || asset?.width || '';
  height = height || asset?.height || '';

  const src = imageUrl(context, asset);

  return (
    <picture>
      <img loading='lazy' alt={alt} src={src} width={width} height={height} srcSet={srcSet(src, imageSizes)} sizes={sizes(imageSizes)} {...imageProps}/>
    </picture>
  );
};

Image.propTypes = {
  asset: PropTypes.object,
  config: PropTypes.object,
  context: PropTypes.object,
  imageProps: PropTypes.object,
  imageSizes: PropTypes.array,
  width: PropTypes.number,
  height: PropTypes.number,
  alt: PropTypes.string,
};

export default Image;