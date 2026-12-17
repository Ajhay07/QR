import {
  LayoutGrid, Tag, Boxes, Cog, PackageCheck, Truck, ShoppingCart,
  ScanLine, Users, History, MapPin, User, Lock, ArrowDownToLine,
  ArrowUpFromLine, ArrowLeftRight, Factory, Armchair, Cpu, Laptop,
  Plug, Package, Wrench, Car, Clock, Asterisk, Plus, X, Printer,
} from 'lucide-react'

// Single source of truth for every icon used across the app — no emoji, ever.
// Category icons are stored in the DB as a key string (e.g. "laptop") and
// resolved here, so new categories just need to reference one of these keys.
export const CATEGORY_ICONS = {
  armchair: Armchair,
  cpu: Cpu,
  laptop: Laptop,
  plug: Plug,
  package: Package,
  wrench: Wrench,
  car: Car,
  box: Boxes,
}

export const NAV_ICONS = {
  dashboard: LayoutGrid,
  assets: Tag,
  raw_materials: Boxes,
  production: Cog,
  finished_goods: PackageCheck,
  dispatch: Truck,
  purchases: ShoppingCart,
  scan: ScanLine,
  partners: Users,
  history: History,
}

const REGISTRY = {
  ...CATEGORY_ICONS,
  ...NAV_ICONS,
  location: MapPin,
  person: User,
  lock: Lock,
  inward: ArrowDownToLine,
  outward: ArrowUpFromLine,
  transfer: ArrowLeftRight,
  consumption: Factory,
  clock: Clock,
  all: Asterisk,
  plus: Plus,
  close: X,
  print: Printer,
}

export default function Icon({ name, size = 18, strokeWidth = 2, className = '', style }) {
  const Cmp = REGISTRY[name] || Package
  return <Cmp size={size} strokeWidth={strokeWidth} className={className} style={style} aria-hidden="true" />
}
