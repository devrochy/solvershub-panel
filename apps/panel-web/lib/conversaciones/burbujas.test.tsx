// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { MessageThread } from "@/app/(app)/conversaciones/_components/message-thread";
import type { MessageItem } from "@/lib/api/types";

function mensaje(overrides: Partial<MessageItem>): MessageItem {
  return {
    id: "m-1",
    direction: "inbound",
    sender_type: "customer",
    content: "",
    status: "sent",
    created_at: "2026-11-14T15:00:00Z",
    ...overrides,
  };
}

afterEach(cleanup);

describe("globos del hilo de conversaciones", () => {
  it("parte un enlace largo dentro del globo en vez de desbordar la pantalla", () => {
    const url =
      "https://calendar.google.com/calendar/render?action=TEMPLATE&text=Evaluaci%C3%B3n+f%C3%ADsica+inicial&dates=20261201T140000Z%2F20261201T150000Z";

    render(
      <MessageThread
        messages={[
          mensaje({
            direction: "outbound",
            sender_type: "agent",
            content: `Agrega a tu calendario: ${url}`,
          }),
        ]}
      />,
    );

    const globo = screen.getByText(/Agrega a tu calendario/).closest(".wrap-anywhere");
    expect(globo).not.toBeNull();
    expect(globo?.className).toMatch(/\bmin-w-0\b/);
    expect(globo?.className).toMatch(/\bmax-w-full\b/);
  });

  it("la fila del mensaje puede encogerse dentro del hilo", () => {
    render(
      <MessageThread
        messages={[mensaje({ content: "Hola, ¿tienen disponibilidad mañana?" })]}
      />,
    );

    const fila = screen
      .getByText("Hola, ¿tienen disponibilidad mañana?")
      .closest(".wrap-anywhere")?.parentElement;
    expect(fila?.className).toMatch(/\bmin-w-0\b/);
    expect(fila?.className).toMatch(/\bmax-w-\[78%\]/);
  });
});
