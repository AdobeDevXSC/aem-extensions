/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { imageUrl } from '../api/aemHeadlessClient';
import { srcSet, sizes } from '../utils/responsive-image';
import brokenImage from '../media/broken.jpg';
import './Image.css';

function Image({ asset, alt = 'WKND image', imageProps = {}, width, height, imageSizes }) {
  if (!asset) {
    return (
      <picture>
        <img src={brokenImage} alt="Not available" />
      </picture>
    );
  }

  const src = imageUrl(asset);

  return (
    <picture>
      <img
        loading="lazy"
        alt={alt}
        src={src}
        width={width || asset.width || ''}
        height={height || asset.height || ''}
        srcSet={srcSet(src, imageSizes)}
        sizes={sizes(imageSizes)}
        {...imageProps}
      />
    </picture>
  );
}

export default Image;
