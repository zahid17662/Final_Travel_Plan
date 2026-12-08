import { useState } from "react";
import type React from "react";
import { useAuth } from "../context/AuthContext";
import Dropdown from "./ui/Dropdown";
import GoogleAccountChooserModal from "./auth/GoogleAccountChooserModal";
import {
  ManageHotelsModal,
  LanguageModal,
  HistoryModal,
  TrashModal,
} from "./wanderlog/WanderlogModals";

const nav = "px-3 py-2 text-xs text-white/90 hover:text-white transition";
const pill = "rounded-full border border-white/25 bg-white/10 backdrop-blur px-4 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition";

interface HeroProps {
  variant?: "landing" | "home";
  onPlanTrip?: () => void;
  onLogin?: () => void;
  onSignup?: () => void;
}

export default function Hero({ variant = "landing", onPlanTrip, onLogin, onSignup }: HeroProps) {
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

  const isLoggedIn = variant === "home" || Boolean(authContext?.isAuthenticated);
  const user = authContext?.user;
  const avatarLetter = user?.name ? user.name.charAt(0).toUpperCase() : "M";

  return (
    <>
      <ManageHotelsModal open={hotelsModalOpen} onClose={() => setHotelsModalOpen(false)} />
      <LanguageModal open={languageModalOpen} onClose={() => setLanguageModalOpen(false)} />
      <HistoryModal open={historyModalOpen} onClose={() => setHistoryModalOpen(false)} />
      <TrashModal open={trashModalOpen} onClose={() => setTrashModalOpen(false)} />
      <GoogleAccountChooserModal open={accountChooserOpen} onClose={() => setAccountChooserOpen(false)} />

      <section className="h-[70svh] min-h-[480px] p-1 sm:h-screen sm:min-h-[640px] sm:p-3">
      <div className="relative h-full overflow-hidden rounded-xl bg-navy sm:rounded-2xl">
        <video className="absolute inset-0 h-full w-full object-cover" src="/hero.mp4" poster="/hero-poster.jpg" autoPlay muted loop playsInline />
        <div className="absolute inset-0 bg-gradient-to-b from-navy/50 via-navy/20 to-navy/60" />
        <div className="pointer-events-none absolute inset-0 grid grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="border-r border-white/10 last:border-r-0" />)}
        </div>

        <header className="relative z-20 flex items-center justify-between px-6 py-5 md:px-10">
          <div className="md:hidden">
            <Dropdown
              align="left"
              trigger={
                <span aria-label="Menu" className="grid h-10 w-10 place-items-center rounded-full text-white">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
                </span>
              }
              items={[
                { label: "Home", href: isLoggedIn ? "#/home" : "#/" },
                { label: "Explore", href: "#/explore" },
                { label: "Guides", href: "#/guides" },
                { label: "Hotels", href: "#/hotels" },
                { label: "Flights", href: "#/flights" },
                ...(isLoggedIn ? [] : [onLogin ? { label: "Log in", onSelect: onLogin } : { label: "Log in", href: "#/login" }]),
              ]}
            />
          </div>
          <nav className="hidden md:flex gap-2">
            <a className={nav} href={isLoggedIn ? "#/home" : "#/"}>Home</a>
            <a className={nav} href="#/explore">Explore</a>
            <a className={nav} href="#/guides">Guides</a>
            <a className={nav} href="#/hotels">Hotels</a>
            <a className={nav} href="#/flights">Flights</a>
          </nav>
          <a href={isLoggedIn ? "#/home" : "#/"} className="absolute left-1/2 -translate-x-1/2 text-center text-white">
            <svg className="mx-auto" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12c5 0 5-6 9-6s4 6 9 6M3 12c5 0 5 6 9 6s4-6 9-6" /></svg>
            <div className="mt-1 text-[10px] font-semibold tracking-[0.3em]">TRAVEL PLAN</div>
          </a>
          {isLoggedIn ? (
            <div className="ml-auto flex items-center gap-3">
              <label className="hidden w-56 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-white backdrop-blur sm:flex">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                <input className="w-full bg-transparent text-xs outline-none placeholder:text-white/70" placeholder="Enter place or user" />
              </label>
              <a href="#/notifications" aria-label="Notifications" className="text-white/90 hover:text-white transition">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" /></svg>
              </a>
              <Dropdown
                align="right"
                trigger={
                  <span
                    aria-label="Account menu"
                    className="grid h-8 w-8 place-items-center rounded-full bg-white/90 text-xs font-bold text-navy transition hover:bg-white cursor-pointer shadow-sm"
                  >
                    {avatarLetter}
                  </span>
                }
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
                  ...(user?.role === "admin" ? [{ label: "🛡️ Admin Panel", href: "#/admin" }] : []),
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
                ]}
              />
            </div>
          ) : (
            <nav className="ml-auto flex items-center gap-3">
              {onLogin ? (
                <button type="button" onClick={onLogin} className={`${nav} hidden cursor-pointer sm:block`}>Login</button>
              ) : (
                <a className={`${nav} hidden sm:block`} href="#/login">Login</a>
              )}
              {onSignup ? (
                <button type="button" onClick={onSignup} className={`${pill} cursor-pointer`}>Signup</button>
              ) : (
                <a className={pill} href="#/signup">Signup</a>
              )}
            </nav>
          )}
        </header>

        <div className="absolute inset-x-0 top-1/2 -translate-y-[58%] px-6 text-center text-white">
          <p className="mx-auto max-w-xs text-xs text-white/85 md:text-sm">Every trip, every step, every detail — beautifully organized from start to finish.</p>
          <h1 className="font-display text-[clamp(4rem,16vw,14rem)] font-bold uppercase leading-[1.05]">Explore</h1>
          {onPlanTrip ? (
            <button
              type="button"
              onClick={onPlanTrip}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-navy hover:bg-white/90 transition shadow-card cursor-pointer"
            >
              Plan a trip <span>→</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isLoggedIn) {
                  location.hash = "#/trips";
                } else if (onSignup) {
                  onSignup();
                } else {
                  location.hash = "#/signup";
                }
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-navy hover:bg-white/90 transition shadow-card cursor-pointer"
            >
              Plan a trip <span>→</span>
            </button>
          )}
        </div>
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 text-white/80">↓</div>
      </div>
    </section>
    </>
  );
}
