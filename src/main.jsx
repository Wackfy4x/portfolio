import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { ContentProvider, fetchContent } from './content/ContentContext.jsx';
import './styles/globals.css';

const root = ReactDOM.createRoot(document.getElementById('root'));

/* Le contenu (modifiable depuis /admin) est chargé avant le premier rendu */
fetchContent().then(content => {
  root.render(
    <React.StrictMode>
      <BrowserRouter>
        <ContentProvider value={content}>
          <App />
        </ContentProvider>
      </BrowserRouter>
    </React.StrictMode>
  );
});
