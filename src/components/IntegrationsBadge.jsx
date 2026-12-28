import PropTypes from 'prop-types';

const statusCopy = {
  incubating: 'In progress',
  archived: 'Archived project'
};

export default function IntegrationsBadge({ status = 'active' }) {
  // Most projects are finished, so there is nothing to announce.
  if (status === 'active') return null;

  return <p className="notice">{statusCopy[status]}</p>;
}

IntegrationsBadge.propTypes = {
  status: PropTypes.oneOf(['active', 'incubating', 'archived'])
};
