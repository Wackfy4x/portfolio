import { Link, useLocation } from 'react-router-dom';

/**
 * Lien vers une section de la page d'accueil (« #projects »…). Sur l'accueil
 * c'est une simple ancre ; depuis une page projet / expérience, on revient à
 * l'accueil puis Home défile jusqu'à la section.
 */
export default function SectionLink({ href, children, ...props }) {
  const { pathname } = useLocation();
  if (pathname === '/') return <a href={href} {...props}>{children}</a>;
  return <Link to={{ pathname: '/', hash: href }} {...props}>{children}</Link>;
}
