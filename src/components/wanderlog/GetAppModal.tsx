import { Button, Modal, useToast } from "../ui";

export function GetAppModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();

  const handleSendLink = (e: React.FormEvent) => {
    e.preventDefault();
    toast.show({
      title: "Download Link Sent",
      description: "Check your email/phone for the direct app download link!",
      tone: "success",
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Get the Wanderlog Mobile App"
      size="md"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-5 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-[#ff5a5f]/10 text-3xl">
          📱
        </div>

        <div>
          <h4 className="text-base font-extrabold text-navy">Plan on web, travel with the app</h4>
          <p className="mt-1 text-xs text-navy/60 max-w-sm mx-auto">
            Access your itinerary offline, get live GPS navigation along your route, and collaborate with friends on the go.
          </p>
        </div>

        {/* QR Code demo */}
        <div className="inline-block rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
          <div className="h-36 w-36 bg-navy/5 rounded-xl flex flex-col items-center justify-center p-2 border border-dashed border-navy/20">
            <span className="text-4xl">📷</span>
            <span className="text-[10px] text-navy/60 font-semibold mt-2">Scan with camera</span>
            <span className="text-[9px] text-ocean-700 font-bold">iOS & Android</span>
          </div>
        </div>

        <form onSubmit={handleSendLink} className="flex gap-2 max-w-sm mx-auto">
          <input
            type="text"
            required
            placeholder="Enter phone or email"
            className="flex-1 rounded-xl border border-navy/20 px-3.5 py-2 text-xs outline-none focus:border-ocean-500"
          />
          <Button type="submit" size="sm">
            Send link
          </Button>
        </form>
      </div>
    </Modal>
  );
}
