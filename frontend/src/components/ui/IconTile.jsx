export default function IconTile({ tone = 'blue', children }) {
  return <span className={`kpi-icon kpi-icon--${tone}`} aria-hidden="true">{children}</span>;
}
