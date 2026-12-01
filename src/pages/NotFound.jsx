import { Link } from 'react-router-dom';
import './detail.css';

export default function NotFound({ title = 'Page introuvable', text = "Cette page n'existe pas ou a été déplacée." }) {
  return (
    <main className="detail detail--empty">
      <div className="container">
        <p className="detail__eyebrow">(404)</p>
        <h1 className="detail__title">{title}</h1>
        <p className="detail__lead">{text}</p>
        <Link to="/" className="btn btn-primary">Retour à l'accueil</Link>
      </div>
    </main>
  );
}
