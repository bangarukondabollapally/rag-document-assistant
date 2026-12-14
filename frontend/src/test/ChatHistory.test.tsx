import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { HISTORY_KEY, loadHistory, serializeHistory, type ChatSession } from "../state/history";
import { answeredEvents, ndjsonResponse, stubApi, workspaceFixture } from "./fixtures";

beforeAll(async () => {
  await import("../components/AnswerBlock");
});

function start() {
  vi.stubGlobal("fetch", stubApi(workspaceFixture(), () => ndjsonResponse(answeredEvents())));
  const user = userEvent.setup();
  const view = render(<App />);
  return { user, ...view };
}

async function ask(user: ReturnType<typeof userEvent.setup>, question: string) {
  const input = await screen.findByLabelText("Question about the document");
  await waitFor(() => expect(input).toBeEnabled());
  await user.type(input, `${question}{Enter}`);
  await screen.findByRole("button", { name: "Copy answer" });
}

const chats = () => screen.getByRole("region", { name: "Chat history" });

function seed(sessions: Partial<ChatSession>[]) {
  const full = sessions.map((session, index) => ({
    id: `chat-${index}`,
    title: `Chat ${index}`,
    pinned: false,
    createdAt: index,
    updatedAt: index,
    turns: [
      {
        id: 1,
        question: `Question ${index}?`,
        documentCount: 1,
        stage: "complete",
        sources: [],
        answer: `Answer ${index}.`,
        outcome: "answered",
        retrievalMs: 1,
        generationMs: 1,
        model: "m",
        error: null,
      },
    ],
    ...session,
  }));
  localStorage.setItem(HISTORY_KEY, serializeHistory(full as ChatSession[]));
}

describe("chat history", () => {
  it("saves a chat as it's answered, and reopens it after a reload", async () => {
    const { user, unmount } = start();
    await ask(user, "What does it do?");
    expect(within(chats()).getByRole("button", { name: "What does it do?" })).toBeInTheDocument();
    unmount();

    const second = start();
    await second.user.click(within(chats()).getByRole("button", { name: "What does it do?" }));
    expect(await screen.findByRole("heading", { name: "What does it do?" })).toBeInTheDocument();
    expect(await screen.findByText("discards")).toBeInTheDocument();
  });

  it("starts a new chat, and switches between saved chats", async () => {
    const { user } = start();
    await ask(user, "First question?");
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.queryByRole("heading", { name: "First question?" })).not.toBeInTheDocument();
    await ask(user, "Second question?");

    await user.click(within(chats()).getByRole("button", { name: "First question?" }));
    expect(screen.getByRole("heading", { name: "First question?" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Second question?" })).not.toBeInTheDocument();
    expect(loadHistory().map((chat) => chat.title).sort()).toEqual(["First question?", "Second question?"]);
  });

  it("renames, pins and deletes a chat, and keeps the changes", async () => {
    seed([{ title: "Budget notes" }, { title: "Contract terms" }]);
    const { user } = start();

    await user.click(within(chats()).getByRole("button", { name: "Options for Budget notes" }));
    await user.click(within(chats()).getByRole("button", { name: "Rename" }));
    const field = screen.getByRole("textbox", { name: "Chat name" });
    await user.clear(field);
    await user.type(field, "2026 budget{Enter}");
    expect(within(chats()).getByRole("button", { name: "2026 budget" })).toBeInTheDocument();

    await user.click(within(chats()).getByRole("button", { name: "Options for 2026 budget" }));
    await user.click(within(chats()).getByRole("button", { name: "Pin" }));
    const pinned = within(chats()).getByRole("heading", { name: "Pinned" }).parentElement!;
    expect(within(pinned).getByRole("button", { name: "2026 budget" })).toBeInTheDocument();

    await user.click(within(chats()).getByRole("button", { name: "Options for Contract terms" }));
    await user.click(within(chats()).getByRole("button", { name: "Delete" }));
    await user.click(within(chats()).getByRole("button", { name: "Delete chat" }));
    expect(within(chats()).queryByRole("button", { name: "Contract terms" })).not.toBeInTheDocument();

    expect(loadHistory().map(({ title, pinned: isPinned }) => ({ title, isPinned }))).toEqual([
      { title: "2026 budget", isPinned: true },
    ]);
  });

  it("cancels a rename with Escape", async () => {
    seed([{ title: "Budget notes" }]);
    const { user } = start();
    await user.click(within(chats()).getByRole("button", { name: "Options for Budget notes" }));
    await user.click(within(chats()).getByRole("button", { name: "Rename" }));
    await user.type(screen.getByRole("textbox", { name: "Chat name" }), " changed{Escape}");
    expect(within(chats()).getByRole("button", { name: "Budget notes" })).toBeInTheDocument();
  });

  it("clears the screen when the open chat is deleted", async () => {
    const { user } = start();
    await ask(user, "Temporary?");
    await user.click(within(chats()).getByRole("button", { name: "Options for Temporary?" }));
    await user.click(within(chats()).getByRole("button", { name: "Delete" }));
    await user.click(within(chats()).getByRole("button", { name: "Delete chat" }));
    expect(screen.queryByRole("heading", { name: "Temporary?" })).not.toBeInTheDocument();
    expect(loadHistory()).toEqual([]);
  });

  it("has no backup or restore controls", () => {
    start();
    expect(within(chats()).queryByRole("button", { name: "Back up" })).not.toBeInTheDocument();
    expect(within(chats()).queryByLabelText("Restore")).not.toBeInTheDocument();
  });
});
