/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useEffect, useState } from 'react';
import { imageUrl } from '../api/aemHeadlessClient';
import './Video.css';

// Shows the video's poster, then starts the video once the page has settled.
function Video({ content }) {
  const [display, setDisplay] = useState('image');
  const videoSrc = imageUrl(content);

  useEffect(() => {
    if (!document.querySelector(`head link[rel="preload"][href="${videoSrc}"]`)) {
      document.querySelector('head').insertAdjacentHTML('beforeend', `<link rel="preload" href="${videoSrc}" as="video"/>`);
    }
  }, [videoSrc]);

  useEffect(() => {
    const timer = setTimeout(() => setDisplay('video'), 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <img
        className="video-placeholder"
        alt="Its the WKND!"
        src={`${videoSrc}/_jcr_content/renditions/cq5dam.zoom.2048.2048.jpeg`}
        width={412}
        data-aue-prop="asset"
        data-aue-type="media"
        data-aue-label="Asset"
      />
      {display === 'video' && (
        <video
          className="video"
          autoPlay
          playsInline
          muted
          loop
          src={videoSrc}
          poster={videoSrc}
          data-aue-prop="asset"
          data-aue-type="media"
          data-aue-label="Asset"
        />
      )}
    </>
  );
}

export default Video;
