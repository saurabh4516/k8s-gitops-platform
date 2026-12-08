import { describe, expect, it } from "vitest";
import { getErrorMessage } from "./api";

describe("API error messages", () => {
  it("shows a clear fallback when the service is unreachable", () => {
    expect(getErrorMessage(new Error("network down"))).toBe("network down");
  });

  it("does not expose unstructured values as an error message", () => {
    expect(getErrorMessage({ code: "ERR_UNKNOWN" })).toBe("Something went wrong. Please try again.");
  });
});
