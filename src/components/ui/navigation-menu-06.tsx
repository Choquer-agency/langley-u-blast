import * as React from "react";
import { ChevronRight, Layers, Menu, X } from "lucide-react";
import ServiceSymbol, { type SymbolName } from "./ServiceSymbol";
import { cn } from "@/lib/utils";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";

type MenuCard = {
  title: string;
  href: string;
  description: string;
  icon: SymbolName;
};
const services: MenuCard[] = [
  {
    title: "DIY cabinets",
    href: "/the-shop/",
    description: "Reserve a cabinet and work on your own parts.",
    icon: "diy",
  },
  {
    title: "Staffed drop-offs",
    href: "/we-blast/",
    description: "Leave your parts with the Langley crew.",
    icon: "dropoff",
  },
  {
    title: "Big Bay",
    href: "/big-bay/",
    description: "Check fit for frames and trailers.",
    icon: "bigbay",
  },
  {
    title: "Automotive parts",
    href: "/services/automotive-parts/",
    description: "Prepare loose components for their next finish.",
    icon: "automotive",
  },
  {
    title: "Rust & paint removal",
    href: "/services/rust-paint-removal/",
    description: "Strip old coatings from metal parts.",
    icon: "removal",
  },
  {
    title: "Wood & furniture",
    href: "/services/wood-furniture/",
    description: "Explore options for doors, trim and panels.",
    icon: "wood",
  },
  {
    title: "Glass etching",
    href: "/services/glass-etching/",
    description: "Discuss a frosted finish for your piece.",
    icon: "etching",
  },
];
const finishes: MenuCard[] = [
  {
    title: "Glass bead",
    href: "/media-types/glass-bead-blasting/",
    description: "A satin finish for suitable metal parts.",
    icon: "bead",
  },
  {
    title: "Soda blasting",
    href: "/media-types/soda-blasting/",
    description: "Gentler cleaning for selected surfaces.",
    icon: "soda",
  },
  {
    title: "Walnut shell",
    href: "/media-types/walnut-shell-blasting/",
    description: "Clean deposits from loose components.",
    icon: "walnut",
  },
];
const visit: MenuCard[] = [
  {
    title: "Hours & directions",
    href: "/location/",
    description: "Find the shop on the Langley Bypass.",
    icon: "location",
  },
  {
    title: "Cabinet fit",
    href: "/the-shop-tour/",
    description: "Measure your part before you visit.",
    icon: "fit",
  },
  {
    title: "First visit FAQ",
    href: "/faq/",
    description: "What to bring and how long to allow.",
    icon: "faq",
  },
  {
    title: "Book a visit",
    href: "/book/",
    description: "Choose a DIY session or a drop-off.",
    icon: "booking",
  },
];
function CardList({ items, label }: { items: MenuCard[]; label: string }) {
  return (
    <div>
      <h2 className="mega-label">{label}</h2>
      <ul className="mega-cards">
        {items.map(({ icon, title, href, description }) => (
          <li key={href}>
            <NavigationMenuLink asChild>
              <a href={href} className="mega-card">
                <ServiceSymbol name={icon} placement="menu" />
                <span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
              </a>
            </NavigationMenuLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
export default function RichNavigationMenu() {
  const [open, setOpen] = React.useState(false);
  const [panel, setPanel] = React.useState("");
  const wrapper = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();
  React.useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) {
        setOpen(false);
        setPanel("");
      }
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const linkStyle = cn(navigationMenuTriggerStyle(), "mega-top");
  return (
    <div
      className="rich-nav"
      ref={wrapper}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open && !panel) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="mega-mobile"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
          setPanel("");
        }}
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      <NavigationMenu
        id={id}
        aria-label="Main"
        viewport={false}
        delayDuration={100}
        value={panel}
        onValueChange={setPanel}
        className={cn("mega-root", open && "mobile-open")}
      >
        <NavigationMenuList>
          <NavigationMenuItem value="services">
            <NavigationMenuTrigger className="mega-top">
              Services
            </NavigationMenuTrigger>
            <NavigationMenuContent className="mega-panel">
              <div className="mega-columns">
                <CardList label="Shop services" items={services} />
                <CardList label="Blasting media" items={finishes} />
              </div>
              <div className="mega-bottom">
                <NavigationMenuLink href="/services/">
                  All services <ChevronRight size={14} />
                </NavigationMenuLink>
                <NavigationMenuLink href="/media-types/">
                  Compare media <Layers size={14} />
                </NavigationMenuLink>
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink href="/rates/" className={linkStyle}>
              Rates
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink href="/examples/" className={linkStyle}>
              Projects
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem value="visit">
            <NavigationMenuTrigger className="mega-top">
              Visit
            </NavigationMenuTrigger>
            <NavigationMenuContent className="mega-panel mega-visit">
              <CardList label="Plan your visit" items={visit} />
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </div>
  );
}
