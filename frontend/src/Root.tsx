import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Landing } from "./components/Landing";

export const CHAT_PATH = "/chat";

// The chat workspace is its own chunk, so the landing page paints without it.
const loadApp = () => import("./App");
const App = lazy(() => loadApp().then((module) => ({ default: module.App })));

/** Two pages, no sign-in: the landing page at "/" and the chat at "/chat". */
export function Root() {
  const [path, setPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const sync = () => setPath(window.location.pathname);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const openChat = useCallback(() => {
    window.history.pushState(null, "", CHAT_PATH);
    window.scrollTo(0, 0);
    setPath(CHAT_PATH);
  }, []);

  const inChat = path.startsWith(CHAT_PATH);

  useEffect(() => {
    document.title = inChat ? "Chat · RAG Document Assistant" : "RAG Document Assistant · Chat with your PDFs";
  }, [inChat]);

  if (inChat) {
    return (
      <Suspense fallback={null}>
        <App />
      </Suspense>
    );
  }
  return <Landing onStart={openChat} onPrefetch={loadApp} />;
}
