import PropTypes from 'prop-types';

export default function TagList({ tags = [] }) {
  if (tags.length === 0) return null;

  return (
    <ul className="tag-list" aria-label="Tags">
      {tags.map((tag) => (
        <li key={tag}>{tag}</li>
      ))}
    </ul>
  );
}

TagList.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.string)
};
