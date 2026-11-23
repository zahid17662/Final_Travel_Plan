import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import Avatar from "./Avatar";
import Button from "./Button";
import Dropdown from "./Dropdown";
import { SearchBar } from "./Field";
import { MenuIcon } from "./icons";
import NotificationsMenu from "./NotificationsMenu";
import GoogleAccountChooserModal from "../auth/GoogleAccountChooserModal";
import {
  ManageHotelsModal,
  LanguageModal,
  HistoryModal,
  TrashModal,
} from "../wanderlog/WanderlogModals";

export const SITE_NAME = "Travel Plan";

export const defaultLinks = [
  { label: "Home", href: "#/home" },
  { label: "Explore", href: "#/explore" },
  { label: "Guides", href: "#/guides" },
  { label: "Hotels", href: "#/hotels" },
  { label: "Flights", href: "#/flights" },
];

export function Logo({ overlay = false, inline = false }: { overlay?: boolean; inline?: boolean }) {
  return (
    <a href="#/" aria-label={SITE_NAME} className={`${inline ? "inline-block" : "absolute left-1/2 -translate-x-1/2"} text-center ${overlay ? "text-white" : "text-navy"}`}>
      <svg className="mx-auto" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12c5 0 5-6 9-6s4 6 9 6M3 12c5 0 5 6 9 6s4-6 9-6" /></svg>
      <div className="mt-1 text-[10px] font-semibold tracking-[0.3em]">{SITE_NAME.toUpperCase()}</div>
    </a>
  );
}

type Props = {
  loggedIn?: boolean;
  overlay?: boolean;
  activeHref?: string;
  links?: { label: string; href: string }[];
  user?: { name: string; image?: string };
  onSearch?: (q: string) => void;
};

export default function Navbar({ loggedIn, overlay = false, activeHref, links = defaultLinks, user, onSearch }: Props) {
  const [hotelsModalOpen, setHotelsModalOpen] = useState(false);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [trashModalOpen, setTrashModalOpen] = useState(false);
  const [accountChooserOpen, setAccountChooserOpen] = useState(false);

  let authContext: ReturnType<typeof useAuth> | null = null;
  try {
    authContext = useAuth();
  } catch {
    authContext = null;
  }

  const isUserLoggedIn = loggedIn ?? authContext?.isAuthenticated ?? false;
  const displayUser = user ?? (authContext?.user ? { name: authContext.user.name, image: authContext.user.avatar } : { name: "M" });

  const linkCls = (active: boolean) =>
    overlay
      ? `rounded-full px-3 py-2 text-xs transition hover:bg-white/10 hover:text-white ${active ? "text-white" : "text-white/80"}`
      : `rounded-full px-3 py-2 text-xs font-medium transition hover:bg-navy/5 hover:text-navy focus-visible:outline-2 focus-visible:outline-navy ${active ? "text-navy" : "text-navy/60"}`;

  return (
    <>
      <ManageHotelsModal open={hotelsModalOpen} onClose={() => setHotelsModalOpen(false)} />
      <LanguageModal open={languageModalOpen} onClose={() => setLanguageModalOpen(false)} />
      <HistoryModal open={historyModalOpen} onClose={() => setHistoryModalOpen(false)} />
      <TrashModal open={trashModalOpen} onClose={() => setTrashModalOpen(false)} />
      <GoogleAccountChooserModal open={accountChooserOpen} onClose={() => setAccountChooserOpen(false)} />

      <header className={`relative z-30 ${overlay ? "text-white" : "sticky top-0 border-b border-navy/10 bg-white/90 text-navy backdrop-blur"}`}>
        <div className="relative flex items-center justify-between px-6 py-4 md:px-10">
          <nav aria-label="Primary" className="hidden gap-2 md:flex">
            {links.map((l) => <a key={l.href} href={l.href} aria-current={l.href === activeHref ? "page" : undefined} className={linkCls(l.href === activeHref)}>{l.label}</a>)}
            {authContext?.user?.role === "admin" && (
              <a
                href="#/admin"
                className="rounded-full px-3 py-2 text-xs font-semibold text-purple-600 bg-purple-50 hover:bg-purple-100 transition flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                Admin
              </a>
            )}
          </nav>
          <div className="md:hidden">
            <Dropdown trigger={<span className={`grid h-9 w-9 place-items-center rounded-full ${overlay ? "bg-white/10" : "bg-surface"}`}><MenuIcon size={18} /></span>} items={[...links.map((l) => ({ label: l.label, href: l.href })), ...(authContext?.user?.role === "admin" ? [{ label: "Admin Panel", href: "#/admin" }] : []), ...(isUserLoggedIn ? [] : [{ label: "Login", href: "#/login" }, { label: "Pricing", href: "#/pricing" }])]} />
          </div>
          <Logo overlay={overlay} />
          {isUserLoggedIn ? (
            <div className="flex items-center gap-3">
              <SearchBar tone={overlay ? "glass" : "light"} className="hidden w-56 sm:flex" onChange={(e) => onSearch?.(e.target.value)} />
              <NotificationsMenu />
              <Dropdown align="right" trigger={<Avatar name={displayUser.name} src={displayUser.image} tone={overlay ? "soft" : "solid"} className={overlay ? "!bg-white/90" : ""} />}
                items={[
                  {
                    label: "Your profile",
                    href: "#/profile",
                    icon: <svg className="w-4 h-4 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
                  },
                  {
                    label: "Manage hotels",
                    onSelect: () => setHotelsModalOpen(true),
                    icon: <svg className="w-4 h-4 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="11" y2="17"/></svg>,
                  },
                  {
                    label: "Settings",
                    href: "#/settings/account",
                    icon: <svg className="w-4 h-4 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
                  },
                  {
                    label: "Language",
                    onSelect: () => setLanguageModalOpen(true),
                    icon: <svg className="w-4 h-4 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>,
                  },
                  {
                    label: "History",
                    onSelect: () => setHistoryModalOpen(true),
                    icon: <svg className="w-4 h-4 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/></svg>,
                  },
                  {
                    label: "Trash",
                    onSelect: () => setTrashModalOpen(true),
                    icon: <svg className="w-4 h-4 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v3M4 7h16"/></svg>,
                  },
                  {
                    label: "My trips",
                    href: "#/trips",
                    icon: <svg className="w-4 h-4 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>,
                  },
                  ...(authContext?.user?.role === "admin" ? [{ label: "🛡️ Admin Panel", href: "#/admin" }] : []),
                  {
                    label: "Switch account",
                    icon: <svg className="w-4 h-4 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>,
                    onSelect: () => setAccountChooserOpen(true),
                  },
                  {
                    label: "Log out",
                    danger: true,
                    icon: <svg className="w-4 h-4 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
                    onSelect: () => {
                      authContext?.logout();
                      window.location.hash = "#/";
                    },
                  },
                ]} />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <a href="#/login" className={`${linkCls(false)} hidden sm:inline`}>Login</a>
              <Button href="#/signup" size="sm" variant={overlay ? "glass" : "primary"}>Signup</Button>
            </div>
          )}
        </div>
      </header>
    </>
  );
}
