import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGaugeHigh,
  faHouse,
  faClipboardList,
  faCirclePlus,
  faMagnifyingGlass,
  faInbox,
  faUsers,
  faBell,
  faGear,
  faUser,
  faCalendarDays,
  faRightFromBracket,
  faBars,
  faPlus,
  faCheck,
  faXmark,
  faArrowRight,
  faArrowLeft,
  faArrowDown,
  faArrowUp,
  faLocationDot,
  faPen,
  faLock,
  faCircleInfo,
  faMagnifyingGlassPlus,
  faCircleCheck,
  faPhone,
  faEnvelope,
  faRotateRight,
  faTriangleExclamation,
  faHandshake,
  faTrash,
  faCloudArrowUp,
  faUserCheck,
  faCircleExclamation,
  faClock,
  faChartColumn,
  faBullhorn,
  faWaveSquare,
  faStar,
  faCamera,
  faTag,
  faIndianRupeeSign,
  faThumbtack,
  faBan,
} from '@fortawesome/free-solid-svg-icons';
import {
  faBell as faBellRegular,
  faStar as faStarRegular,
  faCalendar as faCalendarRegular,
  faClock as faClockRegular,
  faCircleCheck as faCircleCheckRegular,
} from '@fortawesome/free-regular-svg-icons';

export const APP_ICONS = {
  // Navigation
  dashboard: faGaugeHigh,
  feed: faHouse,
  requests: faClipboardList,
  submitRequest: faCirclePlus,
  exploreJobs: faMagnifyingGlass,
  incomingRequests: faInbox,
  providers: faUsers,
  notifications: faBell,
  notificationsRegular: faBellRegular,
  settings: faGear,
  profile: faUser,
  schedule: faCalendarDays,
  analytics: faChartColumn,
  announcements: faBullhorn,
  activity: faWaveSquare,
  logout: faRightFromBracket,
  menu: faBars,

  // Common actions & UI
  search: faMagnifyingGlass,
  plus: faPlus,
  check: faCheck,
  close: faXmark,
  arrowRight: faArrowRight,
  arrowLeft: faArrowLeft,
  incoming: faArrowDown,
  outgoing: faArrowUp,
  location: faLocationDot,
  edit: faPen,
  lock: faLock,
  info: faCircleInfo,
  zoomIn: faMagnifyingGlassPlus,
  verified: faCircleCheck,
  verifiedRegular: faCircleCheckRegular,
  phone: faPhone,
  email: faEnvelope,
  reopen: faRotateRight,
  warning: faTriangleExclamation,
  error: faCircleExclamation,
  handshake: faHandshake,
  trash: faTrash,
  upload: faCloudArrowUp,
  userCheck: faUserCheck,
  clock: faClock,
  clockRegular: faClockRegular,
  calendar: faCalendarDays,
  calendarRegular: faCalendarRegular,
  star: faStar,
  starRegular: faStarRegular,
  camera: faCamera,
  tag: faTag,
  rupee: faIndianRupeeSign,
  pin: faThumbtack,
  ban: faBan,
};

const SIZE_MAP = {
  status: 14,
  button: 15,
  nav: 17,
  stat: 20,
  category: 22,
};

export default function AppIcon({
  name,
  icon,
  variant = 'button',
  size,
  className = '',
  style = {},
  ...props
}) {
  const resolvedIcon = icon || APP_ICONS[name];
  if (!resolvedIcon) return null;

  const px = size ?? SIZE_MAP[variant] ?? 16;

  return (
    <FontAwesomeIcon
      icon={resolvedIcon}
      className={`fa-app-icon ${className}`.trim()}
      style={{ fontSize: `${px}px`, ...style }}
      aria-hidden="true"
      {...props}
    />
  );
}
