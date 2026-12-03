/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { HashRouter, Routes, Route } from 'react-router-dom';
import Screen from './components/Screen';
import ScreenDetails from './components/ScreenDetails';
import Preview from './components/Preview';
import Article from './components/Article';
import Contributor from './components/Contributor';
import { getProject } from './settings';
import './App.css';

function App() {
  return (
    <HashRouter>
      <div className="App">
        <Routes>
          <Route path="/preview/*" element={<Preview />} />
          <Route path="/article/*" element={<Article />} />
          <Route path="/contributor/*" element={<Contributor />} />
          <Route path={`/${getProject()}/*`} element={<ScreenDetails />} />
          <Route path="/*" element={<Screen />} />
        </Routes>
      </div>
    </HashRouter>
  );
}

export default App;
