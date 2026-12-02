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

// The background of a tab is an image of the configuration, in the 900px rendition when it is not served by Dynamic Media.
function tabBackground(image, configuration) {
  if (!image) return {};
  const url = image._dynamicUrl
    ? imageUrl(image)
    : `${imageUrl(image)}/jcr:content/renditions/${configuration.renditionsConfiguration[900]}`;
  return { backgroundImage: `url("${url}")` };
}

// The hero of an adventure is made of its primary image, title and first sentence
function heroContent(adventure) {
  const description = adventure.description.plaintext;
  return {
    navigationColor: 'light-nav',
    teaser: {
      __typename: 'TeaserModel',
      asset: adventure.primaryImage,
      title: adventure.title,
      preTitle: description && description.substring(0, description.indexOf('.')),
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
  ];
  const tabs = [
    ['Overview', adventure.description.html, configuration.overview],
    ['Itinerary', adventure.itinerary.html, configuration.itinerary],
    ['What to Bring', adventure.gearList.html, configuration.whatToBring],
  ];

  return (
    <>
      <Header content={heroContent(adventure)} config={configuration} className="screendetail" />
      <div className="main-body screendetail">
        <div className="inner-content">
          <h2>{adventure.title}</h2>
          <div className="adventure-details">
            <ul>
              {details.map(([label, value]) => (
                <li key={label}>
                  <h6>{label}</h6>
                  <hr />
                  <p>{value}</p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="tab">
              {tabs.map(([label, html, image], index) => (
                <div key={label} className={`item item-${index + 1}`} style={tabBackground(image, configuration)}>
                  <div>
                    <span>{label}</span>
                    <div className="inner-text" dangerouslySetInnerHTML={{ __html: html }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <footer>
        {configuration.footerExperienceFragment &&
          <Delayed waitBeforeShow={700}><Footer config={configuration.footerExperienceFragment} /></Delayed>}
      </footer>
    </>
  );
}

export default ScreenDetails;
