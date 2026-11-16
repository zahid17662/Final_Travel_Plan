import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button, EyeIcon, EyeOffIcon, Input, Modal, useToast } from "../ui";
import { useAuth } from "../../context/AuthContext";
import SocialButtons from "../../pages/auth/SocialButtons";

interface AuthModalProps {
  open: boolean;
  initialMode?: "login" | "signup";
  onClose: () => void;
  onSuccess?: () => void;
  onOpenGoogleAccountChooser?: () => void;
}

export default function AuthModal({
  open,
  initialMode = "login",
  onClose,
  onSuccess,
  onOpenGoogleAccountChooser,
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode, open]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, signup, loginAsDemo } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const handleModeChange = (newMode: "login" | "signup") => {
    setMode(newMode);
    setError(null);
  };

  const handleDemoLogin = async () => {
    try {
      setSubmitting(true);
      setError(null);
      await loginAsDemo();
      toast.show({
        title: "Welcome back!",
        description: "Logged in as Mia Laurent (Demo).",
        tone: "success",
      });
      onClose();
      if (onSuccess) {
        onSuccess();
      } else {
        navigate("/home");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    const cleanPassword = password.trim();
    const cleanName = name.trim();

    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (!cleanPassword) {
      setError("Please enter your password.");
      return;
    }
    if (mode === "signup" && !cleanName) {
      setError("Please enter your name.");
      return;
    }
    if (mode === "signup" && cleanPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    try {
      setSubmitting(true);
      if (mode === "signup") {
        await signup({ name: cleanName, email: cleanEmail, password: cleanPassword });
        toast.show({
          title: "Account created!",
          description: "Welcome to Travel Plan.",
          tone: "success",
        });
      } else {
        await login({ email: cleanEmail, password: cleanPassword });
        toast.show({
          title: "Welcome back!",
          description: "Successfully logged in.",
          tone: "success",
        });
      }

      onClose();
      if (onSuccess) {
        onSuccess();
      } else {
        navigate("/home");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === "login" ? "Log in to Travel Plan" : "Create your account"}
      size="md"
    >
      <div className="space-y-5">
        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-navy/[0.04] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => handleModeChange("login")}
            className={`rounded-lg py-2 transition ${
              mode === "login" ? "bg-white text-navy shadow-sm" : "text-navy/60 hover:text-navy"
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("signup")}
            className={`rounded-lg py-2 transition ${
              mode === "signup" ? "bg-white text-navy shadow-sm" : "text-navy/60 hover:text-navy"
            }`}
          >
            Sign up
          </button>
        </div>

        {/* 1-Click Quick Demo Button */}
        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={submitting}
          className="w-full flex items-center justify-between rounded-xl border border-navy/15 bg-navy/[0.02] p-3 text-left transition hover:border-navy hover:bg-navy/5 active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy text-sm font-bold text-white shadow-sm">
              ⚡
            </span>
            <div>
              <div className="text-xs font-bold text-navy">Quick Demo Login</div>
              <div className="text-[11px] text-navy/60">One-click test as Mia Laurent (Sample Trips)</div>
            </div>
          </div>
          <span className="rounded-full bg-navy px-3 py-1 text-[11px] font-bold text-white">
            Instant Login →
          </span>
        </button>

        {/* Social Authentication */}
        <div>
          <SocialButtons
            onGoogleClick={() => {
              if (onOpenGoogleAccountChooser) {
                onClose();
                onOpenGoogleAccountChooser();
              }
            }}
            onSuccess={() => {
              onClose();
              if (onSuccess) onSuccess();
              else navigate("/home");
            }}
          />
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold text-navy/40">
          <span className="h-px flex-1 bg-navy/10" />
          <span>or with email</span>
          <span className="h-px flex-1 bg-navy/10" />
        </div>

        {/* Error Alert */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Email/Password Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "signup" && (
            <Input
              label="Your name"
              type="text"
              placeholder="e.g. Mia Laurent"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={submitting}
            />
          )}

          <Input
            label="Email address"
            type="email"
            placeholder="you@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
          />

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-bold text-navy">Password</label>
              {mode === "login" && (
                <a
                  href="#/forgot-password"
                  onClick={onClose}
                  className="text-[11px] font-semibold text-navy/70 hover:underline"
                >
                  Forgot password?
                </a>
              )}
            </div>
            <Input
              type={showPassword ? "text" : "password"}
              placeholder={mode === "signup" ? "At least 6 characters" : "Enter your password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-navy/50 hover:text-navy"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              }
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full !mt-5 font-bold"
            loading={submitting}
            disabled={submitting}
          >
            {mode === "login" ? "Log in" : "Create account"}
          </Button>
        </form>

        {/* Switch Mode Footer */}
        <div className="text-center text-xs text-navy/60">
          {mode === "login" ? (
            <p>
              New to Travel Plan?{" "}
              <button
                type="button"
                onClick={() => handleModeChange("signup")}
                className="font-bold text-navy underline hover:opacity-80"
              >
                Create an account
              </button>
            </p>
          ) : (
            <p>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => handleModeChange("login")}
                className="font-bold text-navy underline hover:opacity-80"
              >
                Log in
              </button>
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
