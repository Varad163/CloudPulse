// @vitest-environment jsdom
import { it, vi, expect } from "vitest";
import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { Form } from "./Form";
import { api } from "../../services/api";
it("submits typed monitor settings and refreshes after success", async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  const post = vi.spyOn(api, "post").mockResolvedValue({});
  const refresh = vi.fn();
  render(<Form close={() => {}} refresh={refresh} />);
  fireEvent.change(screen.getByLabelText("Service name"), {
    target: { value: "Docs" },
  });
  fireEvent.change(screen.getByLabelText("Endpoint URL"), {
    target: { value: "https://example.org" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add monitor" }));
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(post).toHaveBeenCalledWith("/monitors", {
    name: "Docs",
    url: "https://example.org",
    description: "",
    interval: 5,
    timeout: 5000,
    isEnabled: true,
  });
});
