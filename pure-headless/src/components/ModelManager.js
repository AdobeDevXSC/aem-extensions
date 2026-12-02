/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import Teaser from './Teaser';
import ImageList from './ImageList';
import PageRef from './PageRef';

export const componentMapping = {
  Teaser,
  ImageList,
  PageRef,
};

// Renders the component that matches the content fragment model of `content`
function ModelManager({ content, config }) {
  const type = content.__typename.replace(/Model/g, '');
  const Component = componentMapping[type];

  if (!Component) return <p>Need to add {type} to ModelManager.</p>;
  return <Component content={content} config={config} />;
}

export default ModelManager;
