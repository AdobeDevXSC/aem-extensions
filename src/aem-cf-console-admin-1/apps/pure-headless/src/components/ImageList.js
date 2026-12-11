/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Image from './Image';
import Error from './Error';
import { addAemHost } from '../api/aemHeadlessClient';
import { usePageRefs } from '../api/usePersistedQueries';
import { linkManager } from '../utils/path';
import brokenImage from '../media/broken.jpg';
import './ImageList.css';

const walk = [':items', 'root', ':items', 'container', ':items'];
const cardModels = ['AdventureModel', 'ArticleModel', 'AuthorModel'];

// Builds the card of an experience fragment from its page model
function experienceFragmentCard({ pageRef, json }, style) {
  const profession = json[Object.keys(json).find((key) => key.startsWith('title_'))];
  const editor = (id) => ({
    'data-aue-resource': `urn:aemconnection:${pageRef._path}/jcr:content/root/container/${id}`,
    'data-aue-prop': 'jcr:title',
    'data-aue-type': 'text',
  });

  const source = json.image || json.contentfragment?.[':items']?.par1?.[':items']?.image || json.contentfragment?.[':items']?.par2?.[':items']?.image;
  let image = { src: brokenImage };
  if (source?.src) {
    image = {
      ...source,
      src: addAemHost(source.src),
    };
  }

  return {
    kind: pageRef.__typename,
    style,
    profession: profession && { ...profession, props: editor(Object.keys(json).find((key) => key.startsWith('title_'))) },
    title: { ...json.title, props: editor(json.title?.id) },
    image,
    path: pageRef._path,
    type: 'xf',
  };
}

function ImageList({ content, config }) {
  const [position, setPosition] = useState(0);
  const items = content.imageListItems ?? [];
  const pageRefItems = items.filter((item) => item.__typename === 'PageRef');
  const { pageRefs, error } = usePageRefs(pageRefItems, walk);

  // Content fragments and experience fragments can be mixed; an unresolved reference is empty.
  const xfCards = new Map((pageRefs || []).map(({ json }, index) => [pageRefItems[index], experienceFragmentCard({ pageRef: pageRefItems[index], json }, content.style)]));
  const cards = items
    .map((item) => (item.__typename === 'PageRef' ? xfCards.get(item) : cardModels.includes(item.__typename) ? item : null))
    .filter(Boolean);
  const uniqueCards = [...new Map(cards.map((card) => [card._path || card.path, card])).values()];
  const adventureGrid = content.style === 'image-grid' && uniqueCards.length > 0 && uniqueCards.every((item) => item.__typename === 'AdventureModel');
  const authorGrid = content.style === 'image-grid' && uniqueCards.length > 0 && uniqueCards.every((item) => item.__typename === 'AuthorModel');

  // The experience fragments are the only content of the list when they fail, so there is nothing else to show
  if (error && !items.some((item) => cardModels.includes(item.__typename))) {
    return <Error errorMessage={error} />;
  }
  if (error) console.error(error);

  const title = content._metadata.stringMetadata
    .filter((item) => item.name === 'title')
    .map((item) => item.value)
    .join('');

  const scroll = (element, left) => {
    element.scrollTo({ left, behavior: 'smooth' });
    setPosition(left);
  };

  const containerChange = (e) => {
    const list = e.target;
    list.nextElementSibling.style.visibility = (list.scrollWidth - list.clientWidth - .5) <= list.scrollLeft ? 'hidden' : 'visible';
    list.previousElementSibling.style.display = list.scrollLeft === 0 ? 'none' : 'unset';
  };

  const editorProps = {
    'data-aue-resource': `urn:aemconnection:${content._path}/jcr:content/data/master`,
    'data-aue-type': 'container',
    'data-aue-prop': 'imageListItems',
    'data-aue-filter': 'image-list',
    'data-aue-label': `Image List(${content.style})`,
    'data-aue-behavior': 'component',
    'data-aue-model': content?._model?._path,
  };

  return (
    <section className={`${content.style} list-container${adventureGrid ? ' adventure-grid' : ''}${authorGrid ? ' author-grid' : ''}`} {...editorProps}>
      {title && <h4>{title}</h4>}
      <i className="arrow left" onClick={(e) => scroll(e.target.nextElementSibling, position - 300)}></i>
      <div className="list" id="list-container-body" onScroll={containerChange}>
        {uniqueCards.map((item) => {
          if (item.__typename === 'AdventureModel') return <AdventureCard key={item._path} item={item} config={config} style={content.style} />;
          if (item.__typename === 'ArticleModel') return <ArticleCard key={item._path} item={item} style={content.style} />;
          if (item.__typename === 'AuthorModel') return <AuthorCard key={item._path} item={item} style={content.style} />;
          return <ExperienceFragmentCard key={item.path} item={item} config={config} />;
        })}
      </div>
      <i className="arrow right" onClick={(e) => scroll(e.target.previousElementSibling, position + 300)}></i>
    </section>
  );
}

function ExperienceFragmentCard({ item, config }) {
  const itemProps = {
    'data-aue-resource': `urn:aemconnection:${item.path}/jcr:content/root/container`,
    'data-aue-type': 'container',
    'data-aue-label': 'Experience Fragment',
    'data-aue-behavior': 'component',
  };

  return (
    <div className="list-item" {...itemProps}>
      <picture>
        <img
          src={item.image.src}
          loading="lazy"
          alt={item.image.alt || 'list image'}
          width="500"
          height="333" />
      </picture>
      <Link to={linkManager(item.path, config)} name={item.title.text || item.name}>
        <span className="title" {...item.title.props}>{item.title.text || item.name}</span>
        {item.style === 'image-grid' && (
          <div className="details">
            <ul>
              <li {...item.profession?.props}>{item.profession?.text}</li>
            </ul>
          </div>
        )}
      </Link>
    </div>
  );
}

function ArticleCard({ item, style }) {
  const editorProps = {
    'data-aue-resource': `urn:aemconnection:${item._path}/jcr:content/data/master`,
    'data-aue-type': 'reference',
    'data-aue-label': `${item.title} Article`,
    'data-aue-behavior': 'component',
  };
  const author = [item.authorFragment?.firstName, item.authorFragment?.lastName].filter(Boolean).join(' ');
  const grid = style === 'image-grid';

  return (
    <div className="list-item article-card" {...editorProps}>
      <Link className="article-card-body" to={`/article${item._path}`} name={item.title}>
        <Image
          asset={item.featuredImage}
          alt={item.title}
          imageProps={{ 'data-aue-prop': 'featuredImage', 'data-aue-type': 'media' }}
          width={grid ? 350 : 500}
          height={grid ? 320 : 360} />
        <div className="article-card-caption">
          <span className="title" data-aue-prop="title" data-aue-type="text">{item.title}</span>
          {author && <span className="author">{author}</span>}
        </div>
      </Link>
    </div>
  );
}

function AuthorCard({ item, style }) {
  const name = [item.firstName, item.lastName].filter(Boolean).join(' ');
  const { pathname } = useLocation();

  return (
    <div
      className="list-item author-card"
      data-aue-resource={`urn:aemconnection:${item._path}/jcr:content/data/master`}
      data-aue-type="reference"
      data-aue-label={`${name} Author`}
      data-aue-behavior="component">
      <div className="author-card-body">
        <Link className="author-card-link" to={`/contributor${item._path}`} state={{ from: pathname }} aria-label={name || 'View contributor'}>
          <Image
            asset={item.profilePicture}
            alt={name}
            imageProps={{ 'data-aue-prop': 'profilePicture', 'data-aue-type': 'media' }}
            width={500}
            height={360} />
          <div className="author-card-caption">
            {name && (
              <h3 className="title">
                <span data-aue-prop="firstName" data-aue-type="text">{item.firstName}</span>
                {item.firstName && item.lastName ? ' ' : ''}
                <span data-aue-prop="lastName" data-aue-type="text">{item.lastName}</span>
              </h3>
            )}
          </div>
        </Link>
        {style === 'image-grid' && item.biography?.html && (
          <div className="author-card-biography" data-aue-prop="biography" data-aue-type="richtext" dangerouslySetInnerHTML={{ __html: item.biography.html }} />
        )}
      </div>
    </div>
  );
}

function AdventureCard({ item, config, style }) {
  const editorProps = {
    'data-aue-resource': `urn:aemconnection:${item._path}/jcr:content/data/master`,
    'data-aue-type': 'reference',
    'data-aue-label': `${item.title} Adventure`,
    'data-aue-behavior': 'component',
    'data-aue-model': item._model?._path,
  };
  const grid = style === 'image-grid';
  const image = (
    <Image
      asset={item.primaryImage}
      alt={item.title}
      imageProps={{ 'data-aue-prop': 'primaryImage', 'data-aue-type': 'media' }}
      width={grid ? 350 : 500}
      height={grid ? 320 : 360} />
  );

  if (grid) {
    return (
      <div className="list-item adventure-card" {...editorProps}>
        <Link className="adventure-card-body" to={linkManager(item._path, config)}>
          <div className="adventure-card-image">
            {image}
            {item.activity && <span className="adventure-card-activity" data-aue-prop="activity" data-aue-type="text">{item.activity}</span>}
          </div>
          <div className="adventure-card-caption">
            <h3 className="title" data-aue-prop="title" data-aue-type="text">{item.title || item.name}</h3>
            <div className="adventure-card-footer">
              <ul className="adventure-card-meta">
                {item.adventureType && <li data-aue-prop="adventureType" data-aue-type="text">{item.adventureType}</li>}
                {item.tripLength && <li data-aue-prop="tripLength" data-aue-type="text">{item.tripLength}</li>}
              </ul>
              <span className="adventure-card-arrow" aria-hidden="true">&rarr;</span>
            </div>
          </div>
        </Link>
      </div>
    );
  }

  return (
    <div className="list-item" {...editorProps}>
      {image}
      <Link name={item.title || item.name} to={linkManager(item._path, config)}>
        <span className="title" data-aue-prop="title" data-aue-type="text">{item.title || item.name}</span>
        {grid && (
          <div className="details">
            <ul>
              <li data-aue-prop="adventureType" data-aue-type="text">{item.adventureType}</li>
              <li data-aue-prop="activity" data-aue-type="text">{item.activity}</li>
              <li data-aue-prop="tripLength" data-aue-type="text">{item.tripLength}</li>
            </ul>
          </div>
        )}
      </Link>
    </div>
  );
}

export default ImageList;
