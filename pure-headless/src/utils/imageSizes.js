/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/

// Image sizes by component; they describe the renditions of an image for its `srcset` and `sizes`.
export const teaserImageSizes = [
  { imageWidth: '660px', renditionName: 'web-optimized-large.webp', size: '(min-width: 1000px) 660px' },
  { imageWidth: '1000px', renditionName: 'web-optimized-large.webp' },
  { imageWidth: '800px', renditionName: 'web-optimized-large.webp' },
  { imageWidth: '600px', renditionName: 'web-optimized-large.webp' },
  { imageWidth: '412px', renditionName: 'web-optimized-medium.webp' },
  { size: '100vw' },
];

export const heroImageSizes = [
  { imageWidth: '1600px', renditionName: 'web-optimized-xlarge.webp' },
  { imageWidth: '1200px', renditionName: 'web-optimized-xlarge.webp' },
  { imageWidth: '1000px', renditionName: 'web-optimized-large.webp' },
  { imageWidth: '800px', renditionName: 'web-optimized-large.webp' },
  { imageWidth: '600px', renditionName: 'web-optimized-medium.webp' },
  { imageWidth: '412px', renditionName: 'web-optimized-small.webp' },
  { size: '100vw' },
];

export const bannerImageSizes = [
  { imageWidth: '2000px', renditionName: 'web-optimized-xlarge.webp' },
  { imageWidth: '1600px', renditionName: 'web-optimized-xlarge.webp' },
  { imageWidth: '1200px', renditionName: 'web-optimized-xlarge.webp' },
  { imageWidth: '1000px', renditionName: 'web-optimized-large.webp' },
  { imageWidth: '750px', renditionName: 'web-optimized-large.webp' },
  { imageWidth: '500px', renditionName: 'web-optimized-large.webp' },
  { imageWidth: '412px', renditionName: 'web-optimized-large.webp' },
  { size: '100vw' },
];

export const listImageSizes = [
  { imageWidth: '500px', renditionName: 'web-optimized-large.webp', size: '(min-width: 1000px) 500px' },
  { imageWidth: '331px', renditionName: 'web-optimized-medium.webp', size: '331px' },
];

export const adventureCardImageSizes = [
  { imageWidth: '350px', renditionName: 'web-optimized-small.webp', size: '350px' },
];
