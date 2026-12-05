/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { getProject } from '../settings';

export const rootPath = 'content/dam';

// Returns the longest start of `b` that is also found in `a`, which is how the adventures home
// overlaps the path from the URL.
export const findOverlap = (a, b) => {
  if (b.length === 0) return '';
  if (a.endsWith(b)) return b;
  if (a.indexOf(b) > 0) return b;
  return findOverlap(a, b.substring(0, b.length - 1));
};

// Turns the path of a content fragment or experience fragment into the app's route.
export const linkManager = (path, config) => {
  if (!path) return '';

  const project = getProject();
  const pos = path.split('/');
  const pos3 = pos.pop();
  const pos2 = pos.pop();
  const pos1 = pos.pop();

  if (path.indexOf('/experience-fragments/') >= 0) {
    return `/site/en/${pos1}/${pos2}/${pos3}`;
  }

  if (config && path.indexOf(config.adventuresHome) === 0) {
    const home = config.adventuresHome.indexOf('/') === 0 ? config.adventuresHome.substring(1) : config.adventuresHome;
    const segments = home.replace('content/dam', '').split('/');
    segments.shift();
    segments.shift();
    return `/${project}/${segments.join('/')}/${pos2}/${pos3}`;
  }

  return path.replace(`/${rootPath}/${project}`, '');
};
