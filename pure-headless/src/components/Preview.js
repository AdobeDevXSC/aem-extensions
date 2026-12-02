/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useParams } from 'react-router-dom';
import Header from './Header';
import ModelManager from './ModelManager';
import Error from './Error';
import Loading from './Loading';
import { usePreview } from '../api/usePersistedQueries';
import './Preview.css';

// Renders a single component or header, as the Universal Editor previews it: #/preview/[modelType]/[path]
function Preview() {
  const [modelType, path] = Object.values(useParams())[0].split(/\/(.*)/s);
  const { configuration, component, error } = usePreview(modelType, path);

  if (error) return <Error errorMessage={error} />;
  if (!configuration) return <Loading />;

  return (
    <>
      {component?.__typename === 'HeaderModel' &&
        <Header content={component} config={configuration} className="screen" />}
      <div className="main-body">
        {component && component.__typename !== 'HeaderModel' && (
          <div className="block">
            <ModelManager content={component} config={configuration} />
          </div>
        )}
      </div>
      <footer></footer>
    </>
  );
}

export default Preview;
