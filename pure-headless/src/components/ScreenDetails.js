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
import Loading from './Loading';
import { imageUrl } from '../api/aemHeadlessClient';
import { useAdventure } from '../api/usePersistedQueries';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import './ScreenDetails.css';

function tabBackground(image) {
  const url = imageUrl(image);
  return url ? { backgroundImage: `url("${url}")` } : {};
}

// The hero of an adventure is made of its primary image, title and first sentence
function heroContent(adventure) {
  const description = adventure.description?.plaintext;
  return {
    navigationColor: 'light-nav',
    teaser: {
      __typename: 'TeaserModel',
      asset: adventure.primaryImage,
      title: adventure.title,
      preTitle: description && description.split('.')[0],
      _metadata: adventure._metadata,
      style: 'hero',
      _path: adventure._path,
    },
  };
}

function ScreenDetails() {
  const path = Object.values(useParams()).pop();
  const { configuration, adventure, error } = useAdventure(path);
  useDocumentTitle(`WKND: ${adventure?.title || ''}`);

  if (error) return <Error errorMessage={error} />;
  if (!adventure) return <Loading />;

  const details = [
    ['Activity', adventure.activity],
    ['Adventure Type', adventure.adventureType],
    ['Trip Length', adventure.tripLength],
    ['Group Size', adventure.groupSize],
    ['Difficulty', adventure.difficulty],
    ['Price', adventure.price],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '');
  const sections = [
    ['overview', 'Overview', adventure.description?.html, configuration.overview],
    ['itinerary', 'Itinerary', adventure.itinerary?.html, configuration.itinerary],
    ['gear', 'What to Bring', adventure.gearList?.html, configuration.whatToBring],
  ].filter(([, , html]) => html);

  return (
    <>
      <Header content={heroContent(adventure)} config={configuration} className="screendetail adventure-detail-header" />
      <main className="main-body adventure-detail">
        <div className="inner-content">
          {details.length > 0 && (
            <section className="adventure-facts" aria-label="Trip details">
              <dl>
                {details.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <div className="adventure-sections">
            {sections.map(([id, label, html, image]) => {
              const background = tabBackground(image);
              return (
                <section key={id} className={`adventure-section adventure-section-${id}${background.backgroundImage ? ' has-image' : ''}`} aria-labelledby={`adventure-${id}`}>
                  {background.backgroundImage && <div className="adventure-section-image" style={background} aria-hidden="true" />}
                  <div className="adventure-section-content">
                    <h2 id={`adventure-${id}`}>{label}</h2>
                    <div className="inner-text" dangerouslySetInnerHTML={{ __html: html }} />
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </main>
      <footer>
        <Delayed waitBeforeShow={700}><Footer config={configuration} /></Delayed>
      </footer>
    </>
  );
}

export default ScreenDetails;
