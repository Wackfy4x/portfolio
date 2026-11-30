import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';

import Navbar from './components/layout/Navbar.jsx';
import Footer from './components/layout/Footer.jsx';
import ScrollToTop from './components/layout/ScrollToTop.jsx';

import Hero                from './components/sections/Hero.jsx';
import TechMarquee         from './components/sections/TechMarquee.jsx';
import About               from './components/sections/About.jsx';
import Skills              from './components/sections/Skills.jsx';
import Projects            from './components/sections/Projects.jsx';
import { Experience, Formations, Hackathons } from './components/sections/Timeline.jsx';
import Certifications      from './components/sections/Certifications.jsx';
import SoftSkillsLanguages from './components/sections/SoftSkillsLanguages.jsx';
import Contact             from './components/sections/Contact.jsx';

import ProjectPage    from './pages/ProjectPage.jsx';
import ExperiencePage from './pages/ExperiencePage.jsx';
import NotFound       from './pages/NotFound.jsx';

/* Chargé à la demande : les visiteurs ne téléchargent jamais le code de l'admin */
const Admin = lazy(() => import('./admin/Admin.jsx'));

function Home() {
  const { hash } = useLocation();

  /* Arrivée depuis une autre page avec une ancre (« /#projects ») */
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash.slice(1));
    if (el) requestAnimationFrame(() => el.scrollIntoView());
  }, [hash]);

  return (
    <main>
      <Hero />
      <TechMarquee />
      <About />
      <Skills />
      <Projects />
      <Experience />
      <Hackathons />
      <Formations />
      <Certifications />
      <SoftSkillsLanguages />
      <Contact />
    </main>
  );
}

function PublicLayout({ children }) {
  const { pathname } = useLocation();
  useEffect(() => { if (pathname !== '/') window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <Navbar />
      {children}
      <Footer />
      <ScrollToTop />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Suspense fallback={null}><Admin /></Suspense>} />
      <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
      <Route path="/projets/:slug" element={<PublicLayout><ProjectPage /></PublicLayout>} />
      <Route path="/experiences/:slug" element={<PublicLayout><ExperiencePage /></PublicLayout>} />
      <Route path="*" element={<PublicLayout><NotFound /></PublicLayout>} />
    </Routes>
  );
}
