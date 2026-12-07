import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPhotoCache, findPlacePhoto } from "./placePhoto";

const file = (title: string, mime = "image/jpeg") => ({
  title: `File:${title}`,
  imageinfo: [{ mime, thumburl: `https://img/${title}`, descriptionurl: `https://page/${title}` }],
});
function stubCommons(...files: ReturnType<typeof file>[]) {
  const pages = Object.fromEntries(files.map((f, i) => [i, f]));
  const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ query: { pages } }) });
  vi.stubGlobal("fetch", mock);
  return mock;
}

beforeEach(() => clearPhotoCache());
afterEach(() => vi.unstubAllGlobals());

describe("findPlacePhoto", () => {
  it("prefers a photo whose file name matches the place", async () => {
    stubCommons(file("Post office.jpg"), file("Cox's Bazar sea beach.jpg"));

    await expect(findPlacePhoto("Cox Bazar Beach", 21.4, 91.9)).resolves.toEqual({
      url: "https://img/Cox's Bazar sea beach.jpg",
      page: "https://page/Cox's Bazar sea beach.jpg",
      nearby: false,
    });
  });

  it("falls back to a photo taken nearby and says so", async () => {
    stubCommons(file("Post office.jpg"));

    await expect(findPlacePhoto("PWD Park", 21.4, 91.9)).resolves.toMatchObject({
      url: "https://img/Post office.jpg",
      nearby: true,
    });
  });

  it("ignores non-photo files and returns null when nothing is left", async () => {
    stubCommons(file("District map.svg", "image/svg+xml"));

    await expect(findPlacePhoto("PWD Park", 21.4, 91.9)).resolves.toBeNull();
  });

  it("asks only once per place", async () => {
    const fetchMock = stubCommons(file("Post office.jpg"));

    await findPlacePhoto("PWD Park", 21.4, 91.9);
    await findPlacePhoto("PWD Park", 21.4, 91.9);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns null on failure and retries next time", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(findPlacePhoto("PWD Park", 21.4, 91.9)).resolves.toBeNull();

    stubCommons(file("Post office.jpg"));
    await expect(findPlacePhoto("PWD Park", 21.4, 91.9)).resolves.not.toBeNull();
  });
});
