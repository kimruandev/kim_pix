import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { resetCsrf, setSessionExpiredHandler, setStepUpHandler } from "@/lib/api/client";
import { server } from "@/test/server";

// jsdom has no matchMedia; motion and some components ask for it.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

// jsdom does not implement scrolling.
Element.prototype.scrollIntoView = vi.fn();

// Every test talks to an MSW mock of the KimPix API; unknown requests fail the test.
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  // Vitest 5 cannot send a file held by jsdom 31: uploads go out with a placeholder content. As in the
  // browser, the multipart Content-Type is only added when the code did not set one.
  const send = globalThis.fetch;
  globalThis.fetch = (input, init) =>
    init?.body instanceof FormData
      ? send(input, { ...init, body: "file", headers: { "Content-Type": "multipart/form-data; boundary=x", ...(init.headers as Record<string, string>) } })
      : send(input, init);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  server.resetHandlers();
  resetCsrf();
  setStepUpHandler(null);
  setSessionExpiredHandler(null);
  document.cookie.split(";").forEach((c) => {
    document.cookie = `${c.split("=")[0].trim()}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  });
});
afterAll(() => server.close());
