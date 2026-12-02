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
import Delayed from './Delayed';
import Error from './Error';
import Image from './Image';
import Loading from './Loading';
import { useArticle } from '../api/usePersistedQueries';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import richTextToHtml from '../utils/richTextToHtml';
import './Article.css';

const authorName = (author) => [author?.firstName, author?.lastName].filter(Boolean).join(' ');

// The shared query also returns the image _path, which would bypass the Dynamic Media rendition
const dynamicMedia = (image) => image && { ...image, _path: undefined };

// The hero of an article is its featured image with the title and the author over it
function heroContent(article) {
  const name = authorName(article.authorFragment);
  return {
    navigationColor: 'light-nav',
    teaser: {
      __typename: 'TeaserModel',
      asset: dynamicMedia(article.featuredImage),
      title: article.title,
      preTitle: name && `By ${name}`,
      style: 'hero',
      _path: article._path,
    },
  };
}

// An article of the magazine: #/article/<path of the article content fragment>
function Article() {
  const route = Object.values(useParams())[0] || '';
  const { configuration, article, error } = useArticle(`/${route}`);
  useDocumentTitle(`WKND: ${article?.title || ''}`);

  if (error) return <Error errorMessage={error} />;
  if (!article) return <Loading />;

  const author = article.authorFragment;
  const name = authorName(author);

  return (
    <>
      <Header content={heroContent(article)} config={configuration} className="screendetail" />
      <article
        className="main-body article-view"
        data-aue-resource={`urn:aemconnection:${article._path}/jcr:content/data/master`}
        data-aue-type="reference"
        data-aue-label={`${article.title} Article`}>
        <div className="article-text" data-aue-prop="main" data-aue-type="richtext" dangerouslySetInnerHTML={{ __html: richTextToHtml(article.main?.json) }} />
        {name && (
          <aside className="article-author">
            {author.profilePicture && <Image asset={dynamicMedia(author.profilePicture)} alt={name} width={96} height={96} />}
            <div>
              <span className="article-author-label">Written by</span>
              <strong>{name}</strong>
              {author.biography?.html && <div dangerouslySetInnerHTML={{ __html: author.biography.html }} />}
            </div>
          </aside>
        )}
      </article>
      <footer>
        <Delayed waitBeforeShow={700}><Footer config={configuration} /></Delayed>
      </footer>
    </>
  );
}

export default Article;
