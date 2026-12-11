/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useParams } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import ModelManager from './ModelManager';
import Delayed from './Delayed';
import Error from './Error';
import Loading from './Loading';
import { useScreen } from '../api/usePersistedQueries';
import { getProject } from '../settings';
import { rootPath } from '../utils/path';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import './Screen.css';

const editorProps = {
  'data-aue-prop': 'block',
  'data-aue-type': 'container',
  'data-aue-filter': 'screen',
  'data-aue-label': 'Screen',
};

function Screen() {
  const route = Object.values(useParams())[0] || '';
  const path = route.includes(rootPath) ? `/${route}` : route ? `/${rootPath}/${getProject()}/${route}` : '';
  const { configuration, screen, title, error } = useScreen(path);
  useDocumentTitle(`WKND: ${title || ''}`);

  if (error) return <Error errorMessage={error} />;
  if (!screen) return <Loading />;

  const screenPath = screen._path || path || configuration.homePage._path;

  return (
    <>
      {screen.header && <Header content={screen.header} config={configuration} className="screen" />}
      <div className="main-body" {...editorProps} data-aue-resource={`urn:aemconnection:${screenPath}/jcr:content/data/master`}>
        {screen.block.filter((item) => item && item.__typename).map((item, index) => (
          <div key={`${item.__typename.toLowerCase().replace(' ', '-')}-block-${index}`} className="block">
            <Delayed waitBeforeShow={200}>
              <ModelManager content={item} config={configuration} />
            </Delayed>
          </div>
        ))}
      </div>
      <footer>
        <Delayed waitBeforeShow={1200}><Footer config={configuration} /></Delayed>
      </footer>
    </>
  );
}

export default Screen;
