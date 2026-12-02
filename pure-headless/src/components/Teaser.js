/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { Link } from 'react-router-dom';
import Video from './Video';
import Image from './Image';
import TextWithPlaceholders from './TextWithPlaceholders';
import { linkManager } from '../utils/path';
import { heroImageSizes, teaserImageSizes } from '../utils/imageSizes';
import './Teaser.css';

const assetProps = {
  'data-aue-prop': 'asset',
  'data-aue-type': 'media',
  'data-aue-label': 'Asset',
};

function Teaser({ content, config, component = true }) {
  const inFrame = window.location !== window.parent.location;
  const { asset, style } = content;

  const editorProps = {
    'data-aue-resource': `urn:aemconnection:${content._path}/jcr:content/data/master`,
    'data-aue-type': 'reference',
    'data-aue-label': `Teaser(${style})`,
    'data-aue-model': content?._model?._path,
  };
  if (component) editorProps['data-aue-behavior'] = 'component';

  return (
    <div {...editorProps}>
      <section className={'teaser ' + style + (inFrame ? ' iframe' : '')}>
        <div className="container">
          {asset && Object.prototype.hasOwnProperty.call(asset, 'format')
            ? <Video content={asset} />
            : <Image imageProps={assetProps} asset={asset} alt={content.title} imageSizes={style === 'hero' ? heroImageSizes : teaserImageSizes} />}
          <div className="content-block">
            {content.title && style === 'hero' && (
              <h1 data-aue-prop="title" data-aue-type="text" data-aue-label="Title">{content.title}</h1>
            )}
            {content.title && style === 'featured' && (
              <h2 data-aue-prop="title" data-aue-type="text" data-aue-label="Title">{content.title}</h2>
            )}
            <span className="seperator"></span>
            {content.preTitle && style === 'hero' && (
              <h2 data-aue-prop="preTitle" data-aue-type="text" data-aue-label="Pre-Title">{content.preTitle}</h2>
            )}
            {content.preTitle && style === 'featured' && (
              <h5 data-aue-prop="preTitle" data-aue-type="text" data-aue-label="Pre-Title">{content.preTitle}</h5>
            )}
            {content.description && style === 'featured' && (
              <p data-aue-prop="description" data-aue-type="text" data-aue-label="Description">
                <TextWithPlaceholders>{content.description.plaintext}</TextWithPlaceholders>
              </p>
            )}
            {content.callToAction && content.callToActionLink && style === 'featured' && (
              <Link
                to={content.callToActionLink.__typename === 'ArticleModel' ? `/article${content.callToActionLink._path}` : linkManager(content.callToActionLink._path, config)}
                data-aue-type="reference"
                data-aue-prop="callToActionLink"
                data-aue-label="Call to Action"
                className="button">{content.callToAction}</Link>
            )}
          </div>
        </div>
        <div className="arrow"></div>
      </section>
    </div>
  );
}

export default Teaser;
