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
      authorProps: { asset: 'primaryImage', preTitle: null },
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
    ['Activity', adventure.activity, 'activity'],
    ['Adventure Type', adventure.adventureType, 'adventureType'],
    ['Trip Length', adventure.tripLength, 'tripLength'],
    ['Group Size', adventure.groupSize, 'groupSize'],
    ['Difficulty', adventure.difficulty, 'difficulty'],
    ['Price', adventure.price, 'price'],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '');
  const sections = [
    ['overview', 'Overview', adventure.description?.html, configuration.overview, 'description'],
    ['itinerary', 'Itinerary', adventure.itinerary?.html, configuration.itinerary, 'itinerary'],
    ['gear', 'What to Bring', adventure.gearList?.html, configuration.whatToBring, 'gearList'],
  ].filter(([, , html]) => html);

  return (
    <>
      <Header content={heroContent(adventure)} config={configuration} className="screendetail adventure-detail-header" />
      <main
        className="main-body adventure-detail"
        data-aue-resource={`urn:aemconnection:${adventure._path}/jcr:content/data/master`}
        data-aue-type="reference"
        data-aue-label={`${adventure.title || 'Adventure'} Adventure`}>
        <div className="inner-content">
          {details.length > 0 && (
            <section className="adventure-facts" aria-label="Trip details">
              <dl>
                {details.map(([label, value, prop]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd data-aue-prop={prop} data-aue-type="text" data-aue-label={label}>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <div className="adventure-sections">
            {sections.map(([id, label, html, image, prop]) => {
              const background = tabBackground(image);
              return (
                <section key={id} className={`adventure-section adventure-section-${id}${background.backgroundImage ? ' has-image' : ''}`} aria-labelledby={`adventure-${id}`}>
                  {background.backgroundImage && <div className="adventure-section-image" style={background} aria-hidden="true" />}
                  <div className="adventure-section-content">
                    <h2 id={`adventure-${id}`}>{label}</h2>
                    <div className="inner-text" data-aue-prop={prop} data-aue-type="richtext" data-aue-label={label} dangerouslySetInnerHTML={{ __html: html }} />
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
