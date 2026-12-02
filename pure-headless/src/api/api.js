import { sessionConfig, appRootPath } from '../utils/context';

// Page references are fetched through the shared proxy, like the persisted queries.
export const pageRef = (url, context, walk) => {
  const config = sessionConfig.requireConfig(appRootPath());
  const { pathname, search } = new URL(url);
  const req = sessionConfig.fetchRequest(config.proxyURL + pathname + search, { method: 'get' }, config);

  if (!walk) return req;

  return req.then((response) => {
    if (response) {
      return response.json().then((json) => { 
        walk.forEach((item) => {
          if (Object.prototype.hasOwnProperty.call(json, item)) {
            json = json[item];
          }
        });
        return json;
      });
    }
  })
    .catch((error) => {
      throw (error);
    });
};