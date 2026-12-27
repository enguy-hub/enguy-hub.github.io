const profiles = [
  { href: 'https://github.com/enguy-hub', label: 'GitHub' },
  { href: 'https://www.linkedin.com/in/hien-nguyen--/', label: 'LinkedIn' },
  { href: 'https://www.researchgate.net/profile/Hien-Nguyen-153', label: 'ResearchGate' }
];

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container">
        <div>
          <p className="mast">Hien</p>
          <p className="colophon">
            © {currentYear} enguy-hub, under{' '}
            <a href="http://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
              CC BY 3.0
            </a>
            . Built with{' '}
            <a href="https://astro.build" target="_blank" rel="noreferrer">
              Astro
            </a>
            .
          </p>
        </div>
        <ul className="links">
          {profiles.map(({ href, label }) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noreferrer">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
