/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/

// Connection settings (AEM host, token, GraphQL namespace) come from the shared browser session,
// see api/aemHeadlessClient.js. These are the app-specific options that remain.
const DEFAULT_PROJECT = 'gql-demo-template';
const DEFAULT_VERSION = 'v1';
const DEFAULT_PLACEHOLDERS_URL = 'https://1154643-geoipplaceholders.adobeio-static.net/api/v1/web/geoip-placeholders';

// Maps the app version to the persisted queries it runs.
export const persistedQueries = {
  v1: { screen: 'gql-demo-screen-v2', configuration: 'gql-demo-configuration' },
  v2: { screen: 'gql-demo-screen-v3', configuration: 'gql-demo-configuration' },
};

export const getQueries = () => persistedQueries[getVersion()] || persistedQueries[DEFAULT_VERSION];
export const getProject = () => localStorage.getItem('project') || DEFAULT_PROJECT;
export const getVersion = () => localStorage.getItem('version') || DEFAULT_VERSION;
export const getPlaceholdersURL = () => localStorage.getItem('placeholdersExtensionURL') || DEFAULT_PLACEHOLDERS_URL;
export const getConfigurationPath = () => `/content/dam/${getProject()}/site/configuration/configuration`;
