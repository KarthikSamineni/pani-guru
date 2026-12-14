/**
 * App icon set (Lucide). Components import from here so the icon library can
 * change in one place. Icons are decorative by default (aria-hidden); give the
 * surrounding control an accessible name.
 */
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  Clock,
  Download,
  History,
  Home,
  ListTodo,
  LogOut,
  Menu,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Settings,
  SkipForward,
  Square,
  Tag,
  Timer,
  Trash2,
  TrendingUp,
  X,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

type IconProps = LucideProps & { size?: number };

function make(Comp: LucideIcon) {
  const Wrapped = ({ size = 18, ...rest }: IconProps) => <Comp size={size} strokeWidth={2} aria-hidden="true" focusable="false" {...rest} />;
  Wrapped.displayName = Comp.displayName;
  return Wrapped;
}

export const HomeIcon = make(Home);
export const CalendarIcon = make(CalendarDays);
export const CalendarPlusIcon = make(CalendarPlus);
export const ChartIcon = make(BarChart3);
export const SettingsIcon = make(Settings);
export const RepeatIcon = make(Repeat);
export const TagIcon = make(Tag);
export const BookIcon = make(BookOpen);
export const HistoryIcon = make(History);
export const PlusIcon = make(Plus);
export const PlayIcon = make(Play);
export const PauseIcon = make(Pause);
export const StopIcon = make(Square);
export const CheckIcon = make(Check);
export const MoreIcon = make(MoreVertical);
export const ChevronLeftIcon = make(ChevronLeft);
export const ChevronRightIcon = make(ChevronRight);
export const MenuIcon = make(Menu);
export const CloseIcon = make(X);
export const LogoutIcon = make(LogOut);
export const ClockIcon = make(Clock);
export const DownloadIcon = make(Download);
export const SearchIcon = make(Search);
export const TrashIcon = make(Trash2);
export const TimerIcon = make(Timer);
export const TasksIcon = make(ListTodo);
export const DoneIcon = make(CircleCheck);
export const PendingIcon = make(CircleDashed);
export const SkipIcon = make(SkipForward);
export const TrendIcon = make(TrendingUp);
