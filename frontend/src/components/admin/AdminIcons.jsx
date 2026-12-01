import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGaugeHigh,
  faUser,
  faClipboardList,
  faChartColumn,
  faBullhorn,
  faWaveSquare,
  faMagnifyingGlass,
  faBell,
  faCircleCheck,
  faCheck,
  faXmark,
  faCircleExclamation,
  faRightFromBracket,
  faClock,
  faBan,
  faTrash,
  faPaperPlane,
  faDownload,
  faArrowTrendUp,
  faLocationDot,
  faTag,
  faMessage,
  faChevronDown,
  faChevronLeft,
  faChevronRight,
  faArrowRight,
  faBars,
} from '@fortawesome/free-solid-svg-icons';

const ICON_MAP = {
  grid: faGaugeHigh,
  user: faUser,
  clipboard: faClipboardList,
  chart: faChartColumn,
  mega: faBullhorn,
  pulse: faWaveSquare,
  search: faMagnifyingGlass,
  bell: faBell,
  check: faCircleCheck,
  tick: faCheck,
  x: faXmark,
  alert: faCircleExclamation,
  logout: faRightFromBracket,
  clock: faClock,
  ban: faBan,
  trash: faTrash,
  send: faPaperPlane,
  download: faDownload,
  trend: faArrowTrendUp,
  pin: faLocationDot,
  tag: faTag,
  message: faMessage,
  chev: faChevronDown,
  left: faChevronLeft,
  right: faChevronRight,
  arrow: faArrowRight,
  menu: faBars,
};

export default function Icon({ name, size = 17, className = '' }) {
  const iconDef = ICON_MAP[name];
  if (!iconDef) return null;

  return (
    <FontAwesomeIcon
      icon={iconDef}
      className={`fa-app-icon ${className}`.trim()}
      style={{ fontSize: `${size}px` }}
      aria-hidden="true"
    />
  );
}
