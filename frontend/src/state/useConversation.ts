import { useCallback, useEffect, useReducer, useRef } from "react";
import { ApiError, streamQuery } from "../api/client";
import { conversationReducer, isBusy, type ConversationAction, type Turn } from "./conversation";

export function useConversation() {
  const [turns, rawDispatch] = useReducer(conversationReducer, []);
  const nextId = useRef(1);
  const active = useRef<AbortController | null>(null);
  // Bumped whenever the conversation is replaced, so a stream from the previous chat
  // can't write into the next one.
  const generation = useRef(0);

  useEffect(() => () => active.current?.abort(), []);

  const ask = useCallback(async (question: string, documentIds: string[]) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const id = nextId.current++;
    const current = generation.current;
    const dispatch = (action: ConversationAction) => {
      if (generation.current === current) rawDispatch(action);
    };
    dispatch({ type: "submit", id, question, documentCount: documentIds.length });

    try {
      for await (const event of streamQuery(question, documentIds, controller.signal)) {
        dispatch({ type: "event", id, event });
      }
      dispatch({ type: "stream_ended", id });
    } catch (error) {
      if (controller.signal.aborted) {
        dispatch({ type: "stopped", id });
      } else if (error instanceof ApiError) {
        dispatch({ type: "failed", id, error: error.toQueryError() });
      } else {
        dispatch({
          type: "failed",
          id,
          error: { code: "network", message: "The connection to the API failed." },
        });
      }
    }
  }, []);

  const stop = useCallback(() => active.current?.abort(), []);

  const reset = useCallback(() => {
    active.current?.abort();
    generation.current++;
    rawDispatch({ type: "reset" });
  }, []);

  /** Replaces the conversation with a saved one. */
  const load = useCallback((saved: Turn[]) => {
    active.current?.abort();
    generation.current++;
    // New questions continue after the saved ones, so ids stay unique within the chat.
    nextId.current = Math.max(nextId.current, ...saved.map((turn) => turn.id + 1));
    rawDispatch({ type: "load", turns: saved });
  }, []);

  const last = turns[turns.length - 1];
  return { turns, ask, stop, reset, load, busy: last ? isBusy(last) : false };
}
