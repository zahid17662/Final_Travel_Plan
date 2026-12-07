import { afterEach, describe, expect, it, vi } from "vitest";
import { authApi, tripsApi } from "./api";

const stubFetch = () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("api request timeouts", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("gives up on creating a trip after 5 seconds", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = stubFetch();

    await tripsApi.create({ title: "Trip to Paris" });

    expect(timeout).toHaveBeenCalledWith(5000);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("never leaves any other request waiting forever", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = stubFetch();

    await authApi.me();

    expect(timeout).toHaveBeenCalledWith(15000);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
});
