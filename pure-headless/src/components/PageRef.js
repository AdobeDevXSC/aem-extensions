/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { Fragment } from 'react';
import Error from './Error';
import { addAemHost } from '../api/aemHeadlessClient';
import { usePageRef } from '../api/usePersistedQueries';
import './PageRef.css';

const walk = [':items', 'root', ':items', 'container', ':items'];

function PageRef({ content }) {
  const { json, error } = usePageRef(content, walk);

  if (error) return <Error errorMessage={error} />;

  return (
    <div className="article-screen">
      {json && Object.keys(json).map((item) => {
        if (item.startsWith('title')) {
          const props = {
            'data-aue-resource': `urn:aemconnection:${content._path}/jcr:content/root/container/${item}`,
            'data-aue-prop': 'jcr:title',
            'data-aue-type': 'text',
            'data-aue-label': 'Title',
          };
          const Element = `${json[item].type}`;
          return <Element {...props} key={json[item].id}>{json[item].text}</Element>;
        } else if (item === 'contentfragment') {
          const cf = json[item];
          return cf.paragraphs.map((paragraph, index) => {
            const par = cf[':items'][`par${index + 1}`];
            return (
              <Fragment key={paragraph}>
                <div dangerouslySetInnerHTML={{ __html: paragraph }} />
                {par && Object.prototype.hasOwnProperty.call(par, ':items') && <Par items={par[':items']} />}
              </Fragment>
            );
          });
        }
        return null;
      })}
    </div>
  );
}

function Par({ items }) {
  const text = Object.prototype.hasOwnProperty.call(items, 'text') ? items.text : '';
  const image = !text && Object.prototype.hasOwnProperty.call(items, 'image') ? items.image : '';

  return (
    <>
      {image && <img src={addAemHost(image.src)} alt={image.alt || ''} />}
      <span dangerouslySetInnerHTML={{ __html: text.text }} />
    </>
  );
}

export default PageRef;
