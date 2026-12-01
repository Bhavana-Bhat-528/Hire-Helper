import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faWrench,
  faBolt,
  faBroom,
  faBookOpen,
  faTruck,
  faPalette,
  faEllipsis,
  faHammer,
  faPaintRoller,
  faHouse,
} from '@fortawesome/free-solid-svg-icons';

export const CATEGORY_ICON_MAP = {
  Plumbing: faWrench,
  Electrical: faBolt,
  Cleaning: faBroom,
  Tutoring: faBookOpen,
  Delivery: faTruck,
  Design: faPalette,
  Carpentry: faHammer,
  Painting: faPaintRoller,
  'Home Repair': faHouse,
  Other: faEllipsis,
};

export function CategoryIcon({ category, size = 16, className = '', style = {} }) {
  const iconDef = CATEGORY_ICON_MAP[category] || faEllipsis;
  return (
    <FontAwesomeIcon
      icon={iconDef}
      className={`fa-app-icon ${className}`.trim()}
      style={{ fontSize: `${size}px`, ...style }}
      aria-hidden="true"
    />
  );
}
