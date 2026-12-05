/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useEffect, useState } from 'react';
import aemHeadlessClient, { getAemConfig, pageRefUrl } from './aemHeadlessClient';
import { recordResponse } from './responseLog';
import { getConfigurationPath, getProject, getQueries } from '../settings';
import { findOverlap } from '../utils/path';

/**
 * This file contains the React custom hooks that:
 * 1. Are called by the React components
 * 2. To get data from AEM GraphQL persisted queries and experience fragment pages
 *
 * Each hook is responsible for:
 * 1. Calling the AEM persisted queries
 * 2. Collecting and transforming the returned data into the format expected by the React view components
 * 3. Setting and returning any error state
 */

const errorMessage = (e) => {
  const details = typeof e.toJSON === 'function' ? e.toJSON() : null;
  return Array.isArray(details)
    ? details.map((error) => error.message).join(', ') || e.message
    : details?.message || e.message;
};

/**
 * Private, shared function that invokes the AEM Headless client in the session's GraphQL namespace.
 *
 * @param {String} persistedQueryName the name of the persisted query, without its namespace
 * @param {*} queryParameters an optional JavaScript object containing query parameters
 * @returns the GraphQL data, or throws an error that names the failing query
 */
export async function fetchPersistedQuery(persistedQueryName, queryParameters) {
  try {
    const namespace = getAemConfig().graphqlEndpoint;
    const response = await aemHeadlessClient.runPersistedQuery(`${namespace}/${persistedQueryName}`, queryParameters);
    return response?.data;
  } catch (e) {
    console.error(e);
    throw new Error(`Error with ${persistedQueryName} request:\n ${errorMessage(e)}`);
  }
}

/**
 * Runs `load` whenever `key` changes and returns `{ data, error }`; stale results are ignored.
 */
function useAsync(load, key) {
  const [state, setState] = useState({ data: null, error: null });

  useEffect(() => {
    let cancelled = false;
    setState({ data: null, error: null });
    load()
      .then((data) => !cancelled && setState({ data, error: null }))
      .catch((e) => !cancelled && setState({ data: null, error: e.message }));
    return () => { cancelled = true; };
    // `load` only depends on `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state;
}

async function fetchConfiguration() {
  const data = await fetchPersistedQuery(getQueries().configuration, { path: getConfigurationPath() });
  recordResponse('configuration', data);
  const item = data?.configurationByPath?.item;
  if (!item) throw new Error(`Cannot find the configuration at ${getConfigurationPath()}`);
  return item;
}

/**
 * Calls the 'gql-demo-configuration' and 'gql-demo-screen' persisted queries.
 *
 * @param {String} path the screen's content fragment path, or '' for the configured home page
 * @returns the site configuration, the screen body, and its title
 */
export function useScreen(path) {
  const { data, error } = useAsync(async () => {
    const configuration = await fetchConfiguration();
    const screenData = await fetchPersistedQuery(getQueries().screen, {
      path: path || configuration.homePage._path,
    });
    recordResponse('screen', screenData);
    const body = Array.isArray(screenData.screen.body) ? screenData.screen.body[0] : screenData.screen.body;
    const title = body._metadata?.stringMetadata?.find((meta) => meta.name === 'title')?.value || '';
    return { configuration, screen: body, title };
  }, path);

  return { ...data, error };
}

/**
 * Calls the 'gql-demo-configuration' and 'article-by-path' persisted queries.
 *
 * @param {String} path the article's content fragment path
 * @returns the site configuration and the article
 */
export function useArticle(path) {
  const { data, error } = useAsync(async () => {
    const configuration = await fetchConfiguration();
    const articleData = await fetchPersistedQuery('article-by-path', { articlePath: path });
    recordResponse('article', articleData);
    const article = articleData?.articleByPath?.item;
    if (!article) throw new Error(`Cannot find the article at ${path}`);
    return { configuration, article };
  }, path);

  return { ...data, error };
}

export function useAuthor(path) {
  const { data, error } = useAsync(async () => {
    const configuration = await fetchConfiguration();
    const authorData = await fetchPersistedQuery('gql-demo-author', { path });
    recordResponse('author', authorData);
    const author = authorData?.authorByPath?.item;
    if (!author) throw new Error(`Cannot find the contributor at ${path}`);
    return { configuration, author };
  }, path);

  return { ...data, error };
}

/**
 * Calls the shared 'article-by-author' persisted query.
 *
 * @param {Object} author the author, with the first and last name that the query filters by
 * @returns the articles written by the author, once the author is known
 */
export function useAuthorArticles(author) {
  const { firstName, lastName } = author || {};
  const { data, error } = useAsync(async () => {
    if (!firstName || !lastName) return [];
    const articleData = await fetchPersistedQuery('article-by-author', { authorFirstName: firstName, authorLastName: lastName });
    recordResponse('authorArticles', articleData);
    return articleData?.articleList?.items || [];
  }, `${firstName}|${lastName}`);

  return { articles: data || [], error };
}

/**
 * Calls the 'gql-demo-configuration' and 'gql-demo-adventure' persisted queries.
 *
 * @param {String} path the adventure's path relative to the adventures home
 * @returns the site configuration and the adventure
 */
export function useAdventure(path) {
  const { data, error } = useAsync(async () => {
    const configuration = await fetchConfiguration();
    const overlap = findOverlap(configuration.adventuresHome, path);
    const query = localStorage.getItem('rda') === 'v1' ? 'gql-demo-adventure-v1' : 'gql-demo-adventure';
    const adventureData = await fetchPersistedQuery(query, {
      path: configuration.adventuresHome + path.replace(overlap, ''),
    });
    return { configuration, adventure: adventureData.adventureByPath.item };
  }, path);

  return { ...data, error };
}

/**
 * Calls the 'gql-demo-configuration' persisted query and the 'gql-demo-[modelType]' query of the component to preview.
 *
 * @param {String} modelType the model of the component, such as 'teaser'
 * @param {String} path the component's content fragment path, without a leading slash
 * @returns the site configuration and the component
 */
export function usePreview(modelType, path) {
  const { data, error } = useAsync(async () => {
    const configuration = await fetchConfiguration();
    const componentData = await fetchPersistedQuery(`gql-demo-${modelType}`, { path: `/${path}` });
    return { configuration, component: componentData.component?.item };
  }, `${modelType}/${path}`);

  return { ...data, error };
}

/**
 * Calls the 'gql-demo-navigation' persisted query.
 *
 * @returns the navigation screens of the current project, by position in the navigation
 */
export function useNavigation(locale = 'en') {
  const { data, error } = useAsync(async () => {
    const navigationData = await fetchPersistedQuery('gql-demo-navigation', { locale });
    recordResponse('navigation', { data: navigationData });
    const project = getProject();
    const items = {};
    navigationData.screenList.items
      .filter((item) => item._path.includes(project) && /^pos\d+$/.test(item.positionInNavigation))
      .forEach((item) => {
        const title = item._metadata.stringMetadata.find((meta) => meta.name === 'title');
        items[item.positionInNavigation] = { name: title ? title.value : '', path: item._path };
      });
    return items;
  }, locale);

  return { navigation: data, error };
}

/**
 * Reads the experience fragment pages of page references, following `walk` through their ':items'.
 * The results are in the order of `pageRefs`.
 */
export function usePageRefs(pageRefs, walk) {
  const urls = pageRefs.map(pageRefUrl);
  const { data, error } = useAsync(
    () => Promise.all(urls.map(async (url) => {
      let json = await aemHeadlessClient.fetchPageRef(url);
      walk.forEach((item) => {
        if (Object.prototype.hasOwnProperty.call(json, item)) json = json[item];
      });
      return { url, json };
    })),
    `${urls.join('|')}#${walk.join('/')}`
  );

  return { pageRefs: data, error };
}

/**
 * Reads the experience fragment page of a single page reference.
 */
export function usePageRef(pageRef, walk) {
  const { pageRefs, error } = usePageRefs(pageRef ? [pageRef] : [], walk);
  return { json: pageRefs?.[0]?.json, error };
}
