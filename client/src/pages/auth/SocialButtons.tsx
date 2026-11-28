import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, useToast } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { getGoogleClientId, launchOfficialGooglePopup, saveGoogleAccount } from "../../services/googleAuth";

const Google = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

const Apple = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>
);

const Facebook = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

interface SocialButtonsProps {
  onSelect?: (provider: string) => void;
  onSuccess?: () => void;
  onGoogleClick?: () => void;
}

export default function SocialButtons({ onSelect, onSuccess, onGoogleClick }: SocialButtonsProps) {
  const { loginWithSocial, loginWithGoogleAccount } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);

  const items = [
    { name: "Google", id: "google", icon: <Google /> },
    { name: "Apple", id: "apple", icon: <Apple /> },
    { name: "Facebook", id: "facebook", icon: <Facebook /> },
  ] as const;

  const handleOAuth = async (id: string, name: string) => {
    if (id === "google") {
      if (onGoogleClick) {
        onGoogleClick();
        return;
      }
      const cid = getGoogleClientId();
      if (cid) {
        setLoadingProvider("google");
        const launched = launchOfficialGooglePopup(
          cid,
          async (profile) => {
            saveGoogleAccount(profile);
            await loginWithGoogleAccount(profile);
            toast.show({
              title: "Signed in with Google",
              description: `Welcome, ${profile.name}!`,
              tone: "success",
            });
            if (onSuccess) onSuccess();
            else navigate("/home", { replace: true });
          },
          (err) => {
            setLoadingProvider(null);
            toast.show({ title: "Google Sign-in", description: err.message, tone: "error" });
          }
        );
        if (launched) return;
      }
    }

    if (onSelect) {
      onSelect(name);
      return;
    }

    try {
      setLoadingProvider(id);
      await loginWithSocial(id);
      toast.show({
        title: `Welcome!`,
        description: `Successfully signed in with ${name}.`,
        tone: "success",
      });
      if (onSuccess) {
        onSuccess();
      } else {
        navigate("/home", { replace: true });
      }
    } catch {
      toast.show({
        title: "Sign in failed",
        description: `Could not sign in with ${name}.`,
        tone: "error",
      });
    } finally {
      setLoadingProvider(null);
    }
  };

  return (
    <div className="space-y-3">
      {items.map(({ name, id, icon }) => (
        <Button
          key={id}
          variant="secondary"
          size="lg"
          className="w-full !py-3"
          icon={icon}
          loading={loadingProvider === id}
          disabled={!!loadingProvider}
          onClick={() => handleOAuth(id, name)}
        >
          Continue with {name}
        </Button>
      ))}
    </div>
  );
}
