import PropTypes from 'prop-types';

const links = [
  { href: '/projects/', label: 'Projects', also: ['/architecture/', '/demos/'] },
  { href: '/blogs/', label: 'Blogs' },
  { href: '/research/', label: 'Research', also: ['/papers/'] }
];

const isCurrent = ({ href, also = [] }, path) => [href, ...also].some((start) => `${path}/`.startsWith(start));

export default function Header({ title = 'HiEN', showBlogs = true, currentPath = '/' }) {
  const visibleLinks = links.filter((link) => showBlogs || link.href !== '/blogs/');

  return (
    <header className="site-header">
      <div className="container">
        <a href="/" className="site-brand">
          <img src="/images/logo.png" alt="" width="44" height="44" />
          <span>{title}</span>
        </a>
        <nav className="site-nav" aria-label="Main">
          {visibleLinks.map((link) => (
            <a key={link.href} href={link.href} aria-current={isCurrent(link, currentPath) ? 'true' : undefined}>
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

Header.propTypes = {
  title: PropTypes.string,
  showBlogs: PropTypes.bool,
  currentPath: PropTypes.string
};
