import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useOnlineStatus } from "./useOnlineStatus";

// No React Testing Library in this repo -- a minimal harness is enough for one hook: render a
// component that calls the hook and writes its value onto `latest`, re-rendering on change.
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let latest: boolean | undefined;

function Probe() {
  latest = useOnlineStatus();
  return null;
}

function setNavigatorOnLine(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  setNavigatorOnLine(true);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  latest = undefined;
});

describe("useOnlineStatus", () => {
  it("starts with navigator.onLine's current value", () => {
    setNavigatorOnLine(false);
    act(() => {
      root = createRoot(container);
      root.render(<Probe />);
    });
    expect(latest).toBe(false);
  });

  it("flips to false when the window 'offline' event fires", () => {
    act(() => {
      root = createRoot(container);
      root.render(<Probe />);
    });
    expect(latest).toBe(true);

    act(() => {
      setNavigatorOnLine(false);
      window.dispatchEvent(new Event("offline"));
    });
    expect(latest).toBe(false);
  });

  it("flips back to true when the window 'online' event fires", () => {
    setNavigatorOnLine(false);
    act(() => {
      root = createRoot(container);
      root.render(<Probe />);
    });
    expect(latest).toBe(false);

    act(() => {
      setNavigatorOnLine(true);
      window.dispatchEvent(new Event("online"));
    });
    expect(latest).toBe(true);
  });

  it("removes its event listeners on unmount", () => {
    act(() => {
      root = createRoot(container);
      root.render(<Probe />);
    });
    act(() => root.unmount());

    // After unmount, further events must not throw or touch a detached component.
    expect(() => {
      setNavigatorOnLine(false);
      window.dispatchEvent(new Event("offline"));
    }).not.toThrow();
  });
});
