import PropTypes from 'prop-types';

/** Demo, architecture and source links, for whichever of them a project has. */
export default function ProjectLinks({ project }) {
  const { liveUrl, architecture, repo } = project;
  if (!liveUrl && !architecture && !repo) return null;

  return (
    <div className="links">
      {liveUrl && (
        <a className="btn btn-primary" href={liveUrl} target="_blank" rel="noreferrer">
          Open the demo
        </a>
      )}
      {architecture && <a href={`/architecture/${architecture.id}/`}>Architecture</a>}
      {repo && (
        <a href={repo} target="_blank" rel="noreferrer">
          Source code
        </a>
      )}
    </div>
  );
}

ProjectLinks.propTypes = {
  project: PropTypes.shape({
    liveUrl: PropTypes.string,
    architecture: PropTypes.shape({ id: PropTypes.string.isRequired }),
    repo: PropTypes.string
  }).isRequired
};
