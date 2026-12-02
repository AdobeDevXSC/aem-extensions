import React, { useEffect, useState, useContext } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import './App.css';
import Screen from './components/screen';
import Preview from './components/preview';
import { ErrorBoundary } from 'react-error-boundary';
import Screendetails from './components/screendetails';
import Error from './components/error';
import { useErrorHandler } from 'react-error-boundary';
import { ThreeDots } from 'react-loader-spinner';
import { AppContext } from './utils/context';
import { Helmet, HelmetProvider } from 'react-helmet-async';

const App = () => {
  const context = useContext(AppContext);
  const [wait, setWait] = useState(true);
  const handleError = useErrorHandler();
  const aemUrl = context.aemHost;

  useEffect(() => {
    if (aemUrl && !document.querySelector(`head link[rel="preconnect"][href="${aemUrl}"]`)) {
      document.querySelector('head').insertAdjacentHTML('beforeend', `<link rel="preconnect" href="${aemUrl}" />`);
    }
  },[aemUrl]);
  
  useEffect(() => {

    setWait(false);

  }, [context, handleError]);

  if (wait) {
    return (<ThreeDots
      height='120'
      width='120'
      radius='9'
      color='rgba(41,41,41)'
      ariaLabel='three-dots-loading'
      wrapperStyle={{}}
      wrapperClassName='.loading'
      visible={true}
    />);
  } else {
    return (
      <HelmetProvider>
        <div className='App'>
          <Helmet>
            <meta name='urn:adobe:aue:system:aemconnection' content={`aem:${aemUrl}`} />
          </Helmet>
          <HashRouter>
            <Routes>
              <Route exact={true} path={'/preview/*'} element={
                <ErrorBoundary
                  FallbackComponent={Error}
                ><Preview /></ErrorBoundary>
              } />

              <Route exact={false} path={'/*'} element={

                <ErrorBoundary
                  FallbackComponent={Error}
                ><Screen /></ErrorBoundary>

              } />

              <Route exact={true} path={'/aem-pure-headless/*'} element={

                <ErrorBoundary
                  FallbackComponent={Error}
                ><Screen /></ErrorBoundary>

              } />
              <Route exact={true} path={`/${context.project}/*`} element={
                <ErrorBoundary
                  FallbackComponent={Error}
                ><Screendetails /></ErrorBoundary>
              } />

            </Routes>
          </HashRouter>
        </div>
      </HelmetProvider>
    );
  }
};

export default App;
