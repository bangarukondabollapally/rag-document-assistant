import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "./components/AppShell";
import { ChatHistory } from "./components/ChatHistory";
import { preloadAnswerBlock } from "./components/ChatMessage";
import { Conversation } from "./components/Conversation";
import { QueryInput } from "./components/QueryInput";
import { Sidebar } from "./components/Sidebar";
import { SourcePanel, type SourceFocus } from "./components/SourcePanel";
import type { Turn } from "./state/conversation";
import { useChatHistory } from "./state/useChatHistory";
import { useConversation } from "./state/useConversation";
import { useDocuments } from "./state/useDocuments";
import { useWorkspace } from "./state/useWorkspace";

export function App() {
  const { workspace, unreachable, refresh } = useWorkspace();
  const documents = useDocuments(workspace, refresh);
  const { turns, ask, stop, reset, load, busy } = useConversation();
  const history = useChatHistory();
  const { activeId, create, saveTurns, setActiveId } = history;
  // The turns last written to history, so viewing a saved chat doesn't re-save it.
  const persisted = useRef<Turn[] | null>(null);
  const [focus, setFocus] = useState<SourceFocus | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const panelTurn = turns.find((turn) => turn.id === focus?.turnId) ?? turns[turns.length - 1] ?? null;
  const { selected, selectedIds } = documents;
  const ready = workspace?.index.state === "ready" && !unreachable && selectedIds.length > 0;

  // Saves the open chat as it changes: at once when an answer settles, and every so often
  // while one streams, so a reload mid-answer keeps the question.
  useEffect(() => {
    if (!activeId || turns.length === 0 || turns === persisted.current) return;
    const timer = setTimeout(
      () => {
        persisted.current = turns;
        saveTurns(activeId, turns);
      },
      busy ? 800 : 0,
    );
    return () => clearTimeout(timer);
  }, [activeId, turns, busy, saveTurns]);

  const handleAsk = useCallback(
    (question: string) => {
      if (!activeId) create(question);
      setFocus(null);
      // Fetched alongside retrieval, so the first answer doesn't wait for the renderer.
      void preloadAnswerBlock();
      // Refreshed afterwards, because the server may have restarted and lost documents
      // while the list wasn't being polled.
      void ask(question, selectedIds).then(refresh);
    },
    [activeId, ask, create, refresh, selectedIds],
  );

  /** Saves what's on screen before another chat replaces it. */
  const leaveChat = useCallback(() => {
    if (activeId && turns.length > 0 && turns !== persisted.current) saveTurns(activeId, turns);
    setFocus(null);
    setSourcesOpen(false);
  }, [activeId, saveTurns, turns]);

  const handleReset = useCallback(() => {
    leaveChat();
    setActiveId(null);
    reset();
  }, [leaveChat, reset, setActiveId]);

  const openChat = useCallback(
    (id: string) => {
      const session = history.sessions.find((candidate) => candidate.id === id);
      if (!session || id === activeId) return;
      leaveChat();
      setActiveId(id);
      persisted.current = session.turns;
      load(session.turns);
    },
    [activeId, history.sessions, leaveChat, load, setActiveId],
  );

  const deleteChat = useCallback(
    (id: string) => {
      if (id === activeId) {
        setFocus(null);
        setSourcesOpen(false);
        reset();
      }
      history.remove(id);
    },
    [activeId, history, reset],
  );

  const inspectSource = useCallback((turnId: number, rank: number) => {
    setFocus({ turnId, rank });
    setSourcesOpen(true);
  }, []);

  let inputBlockedReason: string | null = null;
  if (unreachable) inputBlockedReason = "The API is unreachable.";
  else if (!workspace) inputBlockedReason = "Connecting to the API…";
  else if (workspace.index.state === "loading") inputBlockedReason = "Available when the index has loaded.";
  else if (workspace.index.state === "failed") inputBlockedReason = "The index couldn't be opened.";
  else if (workspace.documents.length === 0) inputBlockedReason = "Upload a PDF to get started.";
  else if (selected.length === 0) {
    const anyReady = workspace.documents.some((document) => document.status === "ready");
    const blocking = documents.blocking;
    if (blocking && blocking.status !== "failed") inputBlockedReason = "Available when a document is ready.";
    else if (anyReady) inputBlockedReason = "Select a document to ask a question.";
    else inputBlockedReason = "Upload a PDF that can be indexed to ask a question.";
  }

  const scope = selected.length === 1 ? (selected[0]?.name ?? null) : selected.length > 1 ? `${selected.length} documents` : null;

  return (
    <AppShell
      documentName={scope}
      centered={turns.length === 0}
      sourcesOpen={sourcesOpen}
      onSourcesOpenChange={setSourcesOpen}
      onNewChat={handleReset}
      sidebar={
        <Sidebar
          workspace={workspace}
          unreachable={unreachable}
          documents={documents}
          onNewChat={handleReset}
          history={<ChatHistory history={history} onSelect={openChat} onDelete={deleteChat} />}
        />
      }
      sources={<SourcePanel turn={panelTurn} focus={focus} onClose={() => setSourcesOpen(false)} />}
      conversation={
        <Conversation
          workspace={workspace}
          unreachable={unreachable}
          turns={turns}
          ready={ready}
          documents={documents}
          onAsk={handleAsk}
          onInspectSource={inspectSource}
        />
      }
      input={
        <QueryInput
          busy={busy}
          blockedReason={inputBlockedReason}
          conversationMemory={workspace?.capabilities.conversation_memory ?? null}
          onSubmit={handleAsk}
          onStop={stop}
        />
      }
    />
  );
}
