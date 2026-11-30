/* Logo de l'entreprise, ou ses initiales s'il n'y en a pas */
export default function CompanyLogo({ exp, size = 64 }) {
  const info = exp.companyInfo || {};
  const initials = (exp.company || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <span className="company-logo" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>
      {info.logo ? <img src={info.logo} alt={`Logo ${exp.company}`} /> : <span aria-hidden="true">{initials}</span>}
    </span>
  );
}
