import PropTypes from 'prop-types';

const statusCopy = {
  active: {
    label: 'Live API integration',
    tone: 'var(--primary)'
  },
  incubating: {
    label: 'In progress',
    tone: '#f59e0b'
  },
  archived: {
    label: 'Archived project',
    tone: '#94a3b8'
  }
};

export default function IntegrationsBadge({ apiKey, status = 'active' }) {
  // Most projects are finished and need no API, so there is nothing to announce.
  if (!apiKey && status === 'active') return null;

  const copy = statusCopy[status] ?? statusCopy.active;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        width: '100%',
        background: 'rgba(22, 36, 32, 0.85)',
        color: copy.tone,
        borderRadius: '1rem',
        border: `1px dashed ${copy.tone}`,
        padding: '0.65rem 0.9rem',
        fontSize: '0.85rem',
        letterSpacing: '0.08em',
        textTransform: 'uppercase'
      }}
    >
      <span>{copy.label}</span>
      {apiKey && <code style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{apiKey}</code>}
    </div>
  );
}

IntegrationsBadge.propTypes = {
  apiKey: PropTypes.string,
  status: PropTypes.oneOf(['active', 'incubating', 'archived'])
};
