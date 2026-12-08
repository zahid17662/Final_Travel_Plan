import { Modal } from "../ui";
import SocialButtons from "../../pages/auth/SocialButtons";

interface GoogleAccountChooserModalProps {
  open: boolean;
  onClose: () => void;
}

/** "Switch account" dialog. Google's own window lists the accounts. */
export default function GoogleAccountChooserModal({ open, onClose }: GoogleAccountChooserModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Switch account">
      <p className="mb-4 text-sm text-navy/60">Choose another Google account to continue.</p>
      <SocialButtons
        onSuccess={() => {
          onClose();
          window.location.hash = "#/home";
        }}
      />
    </Modal>
  );
}
