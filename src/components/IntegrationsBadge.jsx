import PropTypes from 'prop-types';

const statusCopy = {
  active: 'Live API integration',
  incubating: 'In progress',
  archived: 'Archived project'
};

export default function IntegrationsBadge({ apiKey, status = 'active' }) {
  // Most projects are finished and need no API, so there is nothing to announce.
  if (!apiKey && status === 'active') return null;

  return (
    <p className="notice">
      {statusCopy[status] ?? statusCopy.active} {apiKey && <code>{apiKey}</code>}
    </p>
  );
}

IntegrationsBadge.propTypes = {
  apiKey: PropTypes.string,
  status: PropTypes.oneOf(['active', 'incubating', 'archived'])
};
