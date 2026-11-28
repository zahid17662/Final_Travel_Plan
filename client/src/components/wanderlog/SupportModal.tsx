import { useState } from "react";
import { Button, Modal, useToast } from "../ui";

export function SupportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [topic, setTopic] = useState("question");
  const [msg, setMsg] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msg.trim()) return;

    toast.show({
      title: "Support Request Sent",
      description: "Our team will reply to your registered email shortly.",
      tone: "success",
    });
    setMsg("");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="🎧 Wanderlog Support & Feedback"
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!msg.trim()}>
            Send message
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1.5">
            How can we help?
          </label>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-xl border border-navy/20 bg-white p-2.5 text-xs text-navy outline-none focus:border-ocean-500"
          >
            <option value="question">General question about trip planning</option>
            <option value="maps">Offline maps & route sync issue</option>
            <option value="hotel">Hotel reservation inquiry</option>
            <option value="feedback">Product feature request / feedback</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1.5">
            Your message
          </label>
          <textarea
            rows={4}
            required
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Tell us what you need help with or how we can improve…"
            className="w-full rounded-xl border border-navy/20 p-3 text-xs text-navy outline-none focus:border-ocean-500"
          />
        </div>
      </form>
    </Modal>
  );
}
