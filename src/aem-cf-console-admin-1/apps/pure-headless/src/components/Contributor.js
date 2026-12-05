import { Link, useLocation, useParams } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import Delayed from './Delayed';
import Error from './Error';
import Image from './Image';
import Loading from './Loading';
import { useAuthor, useAuthorArticles } from '../api/usePersistedQueries';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import './Contributor.css';

function Contributor() {
  const { '*': route = '' } = useParams();
  const location = useLocation();
  const { configuration, author, error } = useAuthor(`/${route}`);
  // The articles are extra; the profile is shown without them when they cannot load
  const { articles } = useAuthorArticles(author);
  const name = [author?.firstName, author?.lastName].filter(Boolean).join(' ');
  useDocumentTitle(`WKND: ${name || 'Contributor'}`);

  if (error) return <Error errorMessage={error} />;
  if (!author) return <Loading />;

  return (
    <>
      <Header content={{ navigationColor: 'light-nav' }} config={configuration} className="contributor-header" />
      <main className="contributor-detail">
        <Link className="contributor-back" to={location.state?.from || '/'}>&larr; Back to WKND</Link>
        <article
          className="contributor-profile"
          data-aue-resource={`urn:aemconnection:${author._path}/jcr:content/data/master`}
          data-aue-type="reference"
          data-aue-label={`${name || 'Contributor'} Profile`}>
          <div className="contributor-portrait">
            <Image asset={author.profilePicture} alt={name || 'Contributor'} imageProps={{ 'data-aue-prop': 'profilePicture', 'data-aue-type': 'media' }} width={600} height={750} />
          </div>
          <div className="contributor-copy">
            <span className="contributor-label">WKND Contributor</span>
            <h1>
              {name ? (
                <>
                  <span data-aue-prop="firstName" data-aue-type="text">{author.firstName}</span>
                  {author.firstName && author.lastName ? ' ' : ''}
                  <span data-aue-prop="lastName" data-aue-type="text">{author.lastName}</span>
                </>
              ) : 'Contributor'}
            </h1>
            {author.biography?.html && (
              <div className="contributor-biography" data-aue-prop="biography" data-aue-type="richtext" dangerouslySetInnerHTML={{ __html: author.biography.html }} />
            )}
          </div>
        </article>
        {articles.length > 0 && (
          <section className="contributor-articles" aria-labelledby="contributor-articles-title">
            <h2 id="contributor-articles-title">Authored Articles</h2>
            <ul>
              {articles.map((article) => (
                <li key={article._path}>
                  <Link to={`/article${article._path}`}>
                    <Image asset={article.featuredImage} alt={article.title} width={500} height={360} />
                    <span className="contributor-article-title">{article.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <footer>
        <Delayed waitBeforeShow={700}><Footer config={configuration} /></Delayed>
      </footer>
    </>
  );
}

export default Contributor;
