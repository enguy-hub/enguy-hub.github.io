import PropTypes from 'prop-types';
import IntegrationsBadge from './IntegrationsBadge.jsx';
import ProjectLinks from './ProjectLinks.jsx';
import TagList from './TagList.jsx';

/** `children` adds a note below the summary, `picture` replaces the screenshot, and `wide` puts it below the text. */
export default function ProjectCard({ project, children, picture, wide = false }) {
  const { title, question, summary, slug, image, apiKey, status = 'active', tags } = project;

  return (
    <article className={wide ? 'sheet project project-wide' : 'sheet project'}>
      <div className="project-text">
        <div>
          <h2>
            <a href={`/projects/${slug}`}>{title}</a>
          </h2>
          {question && <p className="question">{question}</p>}
        </div>
        <div className="project-about">
          <p>{summary}</p>
          {children}
          <TagList tags={tags} />
          <IntegrationsBadge apiKey={apiKey} status={status} />
        </div>
        <ProjectLinks project={project} />
      </div>
      {picture ?? (image && <img className="shot" {...image} alt={`${title}, screenshot`} loading="lazy" />)}
    </article>
  );
}

ProjectCard.propTypes = {
  project: PropTypes.shape({
    title: PropTypes.string.isRequired,
    question: PropTypes.string,
    summary: PropTypes.string.isRequired,
    slug: PropTypes.string.isRequired,
    /** Attributes for the <img>, from getScreenshot(). */
    image: PropTypes.object,
    apiKey: PropTypes.string,
    status: PropTypes.oneOf(['active', 'incubating', 'archived']),
    tags: PropTypes.arrayOf(PropTypes.string)
  }).isRequired,
  children: PropTypes.node,
  picture: PropTypes.node,
  wide: PropTypes.bool
};
