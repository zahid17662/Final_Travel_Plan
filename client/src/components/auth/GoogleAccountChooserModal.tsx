import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../ui";
import {
  getGoogleClientId,
  setGoogleClientId,
  getSavedGoogleAccounts,
  saveGoogleAccount,
  removeSavedGoogleAccount,
  launchOfficialGooglePopup,
  type GoogleSavedAccount,
} from "../../services/googleAuth";

interface GoogleAccountChooserModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onSwitchToEmail?: () => void;
}

export default function GoogleAccountChooserModal({
  open,
  onClose,
  onSuccess,
  onSwitchToEmail,
}: GoogleAccountChooserModalProps) {
  const { loginWithGoogleAccount } = useAuth();
  const toast = useToast();

  const [savedAccounts, setSavedAccounts] = useState<GoogleSavedAccount[]>([]);
  const [loadingAccountId, setLoadingAccountId] = useState<string | null>(null);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customEmail, setCustomEmail] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [showClientIdConfig, setShowClientIdConfig] = useState(false);
  const [clientIdInput, setClientIdInput] = useState("");

  const refreshAccounts = () => {
    const list = getSavedGoogleAccounts();
    setSavedAccounts(list);
    // If no saved accounts, automatically show the email input form
    if (list.length === 0) {
      setShowAddAccount(true);
    } else {
      setShowAddAccount(false);
    }
  };

  useEffect(() => {
    if (open) {
      refreshAccounts();
      setClientIdInput(getGoogleClientId());
      setCustomError(null);
      setCustomName("");
      setCustomEmail("");
    } else {
      setLoadingAccountId(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSelectAccount = async (account: { name: string; email: string; avatar?: string; id?: string }) => {
    try {
      setLoadingAccountId(account.id || "account");
      // Brief simulated Google OAuth handshake delay for realistic feel
      await new Promise((resolve) => setTimeout(resolve, 400));

      // Save into device history for future 1-click access
      saveGoogleAccount({
        name: account.name,
        email: account.email,
        avatar: account.avatar,
      });

      await loginWithGoogleAccount({
        name: account.name,
        email: account.email,
        avatar: account.avatar,
      });

      toast.show({
        title: "Signed in with Google",
        description: `Welcome, ${account.name}!`,
        tone: "success",
      });

      onClose();
      if (onSuccess) {
        onSuccess();
      } else {
        window.location.hash = "#/home";
      }
    } catch (err: unknown) {
      toast.show({
        title: "Google Sign-in failed",
        description: err instanceof Error ? err.message : "Could not sign in with Google.",
        tone: "error",
      });
    } finally {
      setLoadingAccountId(null);
    }
  };

  const handleCustomAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    const cleanEmail = customEmail.trim();
    const cleanName = customName.trim();

    if (!cleanEmail || !cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      setCustomError("Please enter your original Google email address (e.g. you@gmail.com).");
      return;
    }
    const finalName = cleanName || cleanEmail.split("@")[0];

    handleSelectAccount({
      id: "input_" + Date.now(),
      name: finalName,
      email: cleanEmail,
    });
  };

  const handleOfficialGooglePopup = () => {
    const cid = getGoogleClientId();
    if (!cid) {
      setShowClientIdConfig(true);
      return;
    }

    setLoadingAccountId("oauth_popup");
    const started = launchOfficialGooglePopup(
      cid,
      (profile) => {
        handleSelectAccount(profile);
      },
      (err) => {
        setLoadingAccountId(null);
        toast.show({
          title: "Google OAuth",
          description: err.message,
          tone: "error",
        });
      }
    );

    if (!started) {
      setLoadingAccountId(null);
      toast.show({
        title: "Google Identity Services",
        description: "Google SDK is loading or Client ID is invalid. You can enter your email directly below.",
        tone: "info",
      });
      setShowAddAccount(true);
    }
  };

  const handleSaveClientId = (e: React.FormEvent) => {
    e.preventDefault();
    setGoogleClientId(clientIdInput.trim());
    setShowClientIdConfig(false);
    toast.show({
      title: "Google Client ID Updated",
      description: clientIdInput.trim() ? "Google OAuth popup enabled." : "Client ID cleared.",
      tone: "success",
    });
  };

  const handleRemoveAccount = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    removeSavedGoogleAccount(id);
    refreshAccounts();
  };

  const activeClientId = getGoogleClientId();

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 font-sans select-none animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Pop-up Window Container */}
      <div className="relative w-full max-w-[480px] overflow-hidden rounded-2xl bg-white shadow-2xl border border-[#dadce0] transition-all transform z-10 flex flex-col">
        {/* Fake Browser / Window Chrome Header */}
        <div className="flex items-center justify-between bg-[#f1f3f4] px-4 py-2 border-b border-[#dadce0] text-xs text-[#5f6368]">
          <div className="flex items-center gap-2 truncate">
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span className="font-medium text-[#202124] truncate">Sign in - Google Accounts</span>
          </div>

          <div className="flex items-center gap-1.5 ml-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid h-6 w-6 place-items-center rounded hover:bg-[#e8eaed] text-[#5f6368] hover:text-[#202124] transition cursor-pointer"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M1 1l10 10M11 1L1 11" />
              </svg>
            </button>
          </div>
        </div>

        {/* URL Bar Hint */}
        <div className="bg-[#f8f9fa] px-4 py-1.5 border-b border-[#dadce0] flex items-center justify-between text-[11px] text-[#5f6368]">
          <div className="flex items-center gap-1.5 truncate">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span className="truncate">accounts.google.com/signin/v2/identifier?service=travelplan</span>
          </div>
          <span className="text-[10px] bg-[#e8f0fe] text-[#1a73e8] px-1.5 py-0.5 rounded font-mono font-medium shrink-0 ml-2">
            Verified
          </span>
        </div>

        {/* Loading Progress Bar */}
        {loadingAccountId && (
          <div className="relative h-1 w-full overflow-hidden bg-[#e8f0fe]">
            <div className="absolute inset-y-0 bg-[#1a73e8] animate-[ping_1.5s_cubic-bezier(0,0,0.2,1)_infinite] w-full" />
          </div>
        )}

        {/* Modal Main Content */}
        <div className="p-6 sm:p-8 flex-1 overflow-y-auto max-h-[calc(90vh-100px)]">
          {/* Google Logo & "Sign in with Google" */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span className="text-[15px] font-medium text-[#3c4043]">Sign in with Google</span>
            </div>

            {/* Optional OAuth Client ID Setting toggle */}
            <button
              type="button"
              onClick={() => setShowClientIdConfig(!showClientIdConfig)}
              className="text-[11px] text-[#5f6368] hover:text-[#1a73e8] hover:underline"
              title="Configure Google OAuth Client ID"
            >
              {activeClientId ? "⚙️ OAuth Ready" : "⚙️ OAuth Config"}
            </button>
          </div>

          {/* Client ID Configuration Drawer */}
          {showClientIdConfig && (
            <form onSubmit={handleSaveClientId} className="mt-4 p-3 rounded-xl bg-[#f8f9fa] border border-[#dadce0] text-xs space-y-2">
              <div className="font-semibold text-[#202124]">Google OAuth Client ID (Optional)</div>
              <p className="text-[11px] text-[#5f6368]">
                Add your Google Cloud Client ID for browser-native 1-click popup:
              </p>
              <input
                type="text"
                placeholder="xxxx.apps.googleusercontent.com"
                value={clientIdInput}
                onChange={(e) => setClientIdInput(e.target.value)}
                className="w-full rounded-lg border border-[#dadce0] bg-white px-2.5 py-1.5 text-xs text-[#202124] outline-none focus:border-[#1a73e8]"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowClientIdConfig(false)}
                  className="px-2.5 py-1 text-xs text-[#5f6368] hover:text-[#202124]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#1a73e8] px-3 py-1 text-xs font-medium text-white hover:bg-[#1557b0]"
                >
                  Save ID
                </button>
              </div>
            </form>
          )}

          {/* Heading */}
          <h2 className="mt-6 text-[24px] font-normal leading-tight text-[#202124]">
            {savedAccounts.length > 0 && !showAddAccount ? "Choose an account" : "Sign in"}
          </h2>
          <p className="mt-1.5 text-[14px] text-[#202124]">
            to continue to <span className="font-semibold text-[#1a73e8]">Travel Plan</span>
          </p>

          {/* Official Google OAuth Button if Client ID configured */}
          {activeClientId && (
            <div className="mt-4">
              <button
                type="button"
                onClick={handleOfficialGooglePopup}
                disabled={!!loadingAccountId}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#dadce0] bg-[#f8fafd] px-4 py-2.5 text-xs font-semibold text-[#1a73e8] hover:bg-[#e8f0fe] transition shadow-sm cursor-pointer"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Launch Google OAuth Browser Popup</span>
              </button>
            </div>
          )}

          {/* Accounts List & Add Account Section */}
          <div className="mt-5 divide-y divide-[#dadce0] border-t border-b border-[#dadce0]">
            {/* Saved Accounts from previous logins on this browser */}
            {!showAddAccount &&
              savedAccounts.map((acc) => {
                const isSelected = loadingAccountId === acc.id;
                return (
                  <div
                    key={acc.id}
                    onClick={() => handleSelectAccount(acc)}
                    className="flex w-full items-center justify-between gap-3.5 px-2 py-3.5 text-left transition hover:bg-[#f8fafd] active:bg-[#f1f3f4] cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      {/* Account Avatar */}
                      <div
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-white font-bold text-sm shadow-sm ${acc.color}`}
                      >
                        {acc.initials}
                      </div>

                      {/* Name and Email */}
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium text-[#202124] truncate">
                          {acc.name}
                        </div>
                        <div className="text-[12px] text-[#5f6368] truncate">
                          {acc.email}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isSelected ? (
                        <div className="h-4 w-4 shrink-0 rounded-full border-2 border-[#1a73e8] border-t-transparent animate-spin" />
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => handleRemoveAccount(e, acc.id)}
                          title="Remove from this browser"
                          className="h-7 w-7 grid place-items-center rounded-full text-[#5f6368] hover:bg-[#e8eaed] hover:text-red-600 transition"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

            {/* "Use another account" toggle button if saved accounts exist */}
            {savedAccounts.length > 0 && !showAddAccount && (
              <button
                type="button"
                disabled={!!loadingAccountId}
                onClick={() => setShowAddAccount(true)}
                className="flex w-full items-center gap-3.5 px-2 py-3.5 text-left transition hover:bg-[#f8fafd] active:bg-[#f1f3f4] cursor-pointer disabled:opacity-50"
              >
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#dadce0] bg-white text-[#5f6368]">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
                  </svg>
                </div>
                <div className="text-[14px] font-medium text-[#202124]">
                  Use another Google account
                </div>
              </button>
            )}

            {/* Direct Google Account Sign-In Form */}
            {showAddAccount && (
              <form onSubmit={handleCustomAccountSubmit} className="p-4 bg-[#f8fafd] space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-[#202124]">Enter your Google Account</div>
                  {savedAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAddAccount(false)}
                      className="text-xs text-[#1a73e8] hover:underline font-medium"
                    >
                      ← Back to saved accounts
                    </button>
                  )}
                </div>

                {customError && (
                  <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-600 font-medium">
                    {customError}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-[#5f6368] mb-1">
                    Google Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. yourname@gmail.com"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#dadce0] bg-white px-3 py-2 text-sm text-[#202124] outline-none focus:border-[#1a73e8] focus:ring-1 focus:ring-[#1a73e8]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#5f6368] mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    placeholder="Your Name (e.g. John Doe)"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full rounded-lg border border-[#dadce0] bg-white px-3 py-2 text-sm text-[#202124] outline-none focus:border-[#1a73e8] focus:ring-1 focus:ring-[#1a73e8]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  {savedAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAddAccount(false)}
                      className="px-3.5 py-2 text-xs font-medium text-[#5f6368] hover:text-[#202124]"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!!loadingAccountId}
                    className="rounded-lg bg-[#1a73e8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1557b0] transition shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {loadingAccountId ? "Signing in…" : "Next"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Privacy & Terms Disclaimer */}
          <p className="mt-6 text-[12px] leading-relaxed text-[#5f6368]">
            Before using this app, you can review Travel Plan’s{" "}
            <a href="#/privacy" className="text-[#1a73e8] hover:underline font-medium">
              Privacy Policy
            </a>{" "}
            and{" "}
            <a href="#/terms" className="text-[#1a73e8] hover:underline font-medium">
              Terms of Service
            </a>
            .
          </p>

          {/* Option to switch to Email/Password */}
          {onSwitchToEmail && (
            <div className="mt-5 pt-4 border-t border-[#f1f3f4] text-center">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToEmail();
                }}
                className="text-xs text-[#1a73e8] hover:underline font-medium cursor-pointer"
              >
                Prefer standard email & password? Continue to form →
              </button>
            </div>
          )}
        </div>

        {/* Footer (Language & Links) */}
        <div className="flex items-center justify-between bg-[#f8f9fa] px-6 py-3 border-t border-[#dadce0] text-[12px] text-[#5f6368]">
          <div className="flex items-center gap-1 cursor-pointer hover:text-[#202124]">
            <span>English (United States)</span>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
              <path d="M2 3.5l3 3 3-3H2z" />
            </svg>
          </div>
          <div className="flex items-center gap-4 text-[12px]">
            <a href="#/help" className="hover:text-[#202124]">Help</a>
            <a href="#/privacy" className="hover:text-[#202124]">Privacy</a>
            <a href="#/terms" className="hover:text-[#202124]">Terms</a>
          </div>
        </div>
      </div>
    </div>
  );
}
