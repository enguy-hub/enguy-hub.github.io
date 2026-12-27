import PropTypes from 'prop-types';
import IntegrationsBadge from './IntegrationsBadge.jsx';
import ProjectLinks from './ProjectLinks.jsx';

/** `children` replaces the summary, and `picture` the screenshot. */
export default function ProjectCard({ project, children, picture }) {
  const { title, summary, slug, image, apiKey, status = 'active' } = project;

  return (
    <article className="sheet project">
      <h2>
        <a href={`/projects/${slug}`}>{title}</a>
      </h2>
      {children ?? <p>{summary}</p>}
      <ProjectLinks project={project} />
      <IntegrationsBadge apiKey={apiKey} status={status} />
      {picture ?? (image && <img className="shot" {...image} alt={`${title}, screenshot`} loading="lazy" />)}
    </article>
  );
}

ProjectCard.propTypes = {
  project: PropTypes.shape({
    title: PropTypes.string.isRequired,
    summary: PropTypes.string.isRequired,
    slug: PropTypes.string.isRequired,
    /** Attributes for the <img>, from getScreenshot(). */
    image: PropTypes.object,
    apiKey: PropTypes.string,
    status: PropTypes.oneOf(['active', 'incubating', 'archived'])
  }).isRequired,
  children: PropTypes.node,
  picture: PropTypes.node
};
