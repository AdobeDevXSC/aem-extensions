import { createContext } from 'react';
import BrokenImage from '../media/broken.jpg';

const defaultEndpoint = '/content/_cq_graphql/wknd-shared/endpoint.json';
const defaultProject = 'gql-demo-template'; //'wknd-headless';
const defaultPlaceholdersExtensionURL = 'https://1154643-geoipplaceholders.adobeio-static.net/api/v1/web/geoip-placeholders';
const defaultVersion = 'v1';

// Connection settings are saved on the landing page and shared with the other apps.
export const sessionConfig = window.WkndSessionConfig;
export const appRootPath = () => sessionConfig.appRootPath('pure-headless');

const readSession = () => {
  try {
    return sessionConfig.read(appRootPath());
  } catch (error) {
    console.error(error);
    return null;
  }
};

const session = readSession();
const aemHost = session ? session.aemHost : '';
// Images and page references are served from Publish, even when the AEM host is Author.
const serviceURL = aemHost ? aemHost.replace('://author-', '://publish-') + '/' : '';

export const AppContext = createContext({
  auth: '',
  endpoint: defaultEndpoint,
  project: localStorage.project || defaultProject,
  aemHost: aemHost,
  serviceURL: serviceURL,
  defaultServiceURL: '',
  placeholdersExtensionURL: localStorage.placeholdersExtensionURL || defaultPlaceholdersExtensionURL,
  brokenImage: BrokenImage,
  screenResponse: {},
  navigationResponse: {},
  version: localStorage.version || defaultVersion
});
