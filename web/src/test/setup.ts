import { configure } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { setAccessToken } from "../api/client";
import { queryClient } from "../api/queryClient";

// jsdom draws <dialog> but does not open it.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.open = false;
};
window.scrollTo = () => undefined;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  setAccessToken(null);
  queryClient.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.dispatchEvent(new Event("online"));
});

// The default second is too short for the first render on a busy machine.
configure({ asyncUtilTimeout: 5_000 });
