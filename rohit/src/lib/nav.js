import {
  Activity,
  FileStack,
  Gavel,
  Layers,
  LayoutDashboard,
  ScrollText,
  Target,
  UserCheck,
} from "lucide-react";

export const NAV_ITEMS = [
  { to: "/", label: "Control room", icon: LayoutDashboard },
  { to: "/cases", label: "Cases", icon: FileStack },
  { to: "/decisions", label: "Decisions", icon: Gavel },
  { to: "/policies", label: "Policies", icon: ScrollText },
  { to: "/calibration", label: "Calibration", icon: Target },
  { to: "/drift", label: "Drift monitor", icon: Activity },
  { to: "/reviews", label: "Human review", icon: UserCheck },
  { to: "/domains", label: "Domains", icon: Layers },
];