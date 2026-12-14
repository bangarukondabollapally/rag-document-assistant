import { useEffect, type MouseEvent, type ReactNode } from "react";
import { ArrowRightIcon, DocumentGlyph, LayersGlyph, LogoMark, QuoteGlyph, SparkGlyph } from "./Icons";
import styles from "./Landing.module.css";

const FEATURES = [
  {
    icon: <DocumentGlyph />,
    title: "Answers from your pages",
    text: "Questions are answered from the passages found in your PDF, not from whatever the model remembers.",
  },
  {
    icon: <QuoteGlyph />,
    title: "Sources on every answer",
    text: "Each answer links to the passages behind it, with page numbers, so you can check it in a click.",
  },
  {
    icon: <LayersGlyph />,
    title: "Several PDFs at once",
    text: "Upload as many documents as you need, then choose which ones a question should search.",
  },
  {
    icon: <SparkGlyph />,
    title: "No sign-up",
    text: "There's no account to create. Open the chat, upload a PDF and ask your first question.",
  },
];

const STEPS = [
  { title: "Upload a PDF", text: "It's split into passages and indexed, once, so later questions are quick." },
  { title: "Ask in plain language", text: "Type a question the way you'd ask a colleague who has read the document." },
  { title: "Check the sources", text: "Open any cited passage beside the answer to see exactly where it came from." },
];

const FAQ: { question: string; answer: ReactNode }[] = [
  { question: "Do I need an account?", answer: "No. Open the chat, upload a PDF and start asking. There's nothing to sign up for." },
  {
    question: "What can I upload?",
    answer: "PDF files with selectable text. The server sets the size limit, which is 50 MB unless it's been changed.",
  },
  {
    question: "Can an answer be wrong?",
    answer:
      "It can. The model is told to answer only from the passages it was given, and to say so when they don't contain the answer. It can still make mistakes, which is why every answer shows its sources.",
  },
  {
    question: "Does it remember my earlier questions?",
    answer: "No. Each question is answered on its own, so include the details you need in every question.",
  },
  {
    question: "Are my chats saved?",
    answer:
      "Yes, in this browser, so they're still there when you come back. You can pin, rename and delete them. They aren't shared with other browsers or devices.",
  },
  {
    question: "Who can see my documents?",
    answer:
      "Only you, in this browser. Without an account, the app recognizes your browser instead, so other visitors can't see, search or delete what you upload. Another browser or device starts with no documents.",
  },
  {
    question: "How long are my documents kept?",
    answer:
      "They're stored on the server running the app until you delete them. On a host without a persistent disk, they're removed whenever the server restarts. Clearing this site's cookies also loses access to them.",
  },
];

interface LandingProps {
  onStart: () => void;
  onPrefetch: () => Promise<unknown>;
}

export function Landing({ onStart, onPrefetch }: LandingProps) {
  useEffect(() => {
    // Wakes an API that sleeps when idle, so it's likely ready by the time the chat opens.
    void fetch("/api/workspace").catch(() => {});
    // Then fetches the chat's code while the visitor reads.
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1500));
    idle(() => void onPrefetch().catch(() => {}));
  }, [onPrefetch]);

  function start(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onStart();
  }

  const cta = (label: string, variant = styles.primary) => (
    <a href="/chat" className={`${styles.button} ${variant}`} onClick={start} onPointerEnter={() => void onPrefetch()}>
      {label}
      <ArrowRightIcon />
    </a>
  );

  return (
    <div className={styles.page}>
      <header className={styles.navWrap}>
        <nav className={styles.nav} aria-label="Main">
          <a href="/" className={styles.brand}>
            <span className={styles.logo}>
              <LogoMark />
            </span>
            RAG Document Assistant
          </a>
          <div className={styles.links}>
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#faq">FAQ</a>
          </div>
          {cta("Start chatting")}
        </nav>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.rings} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className={styles.eyebrow}>Free · No sign-up</span>
          <h1 className={styles.title}>
            Chat with your <mark>PDFs.</mark><br />
            Check every answer.
          </h1>
          <p className={styles.lede}>
            Upload a document, ask in plain language, and get answers drawn from its pages, with the passages behind
            them one click away.
          </p>
          <div className={styles.ctas}>
            {cta("Start chatting")}
            <a href="#how" className={`${styles.button} ${styles.secondary}`}>
              How it works
            </a>
          </div>

          <div className={styles.preview} aria-hidden="true">
            <div className={styles.previewBar}>
              <span />
              <span />
              <span />
            </div>
            <div className={styles.previewBody}>
              <div className={styles.previewSidebar}>
                <div className={styles.previewNew}>New chat</div>
                <div className={styles.previewLabel}>Documents</div>
                <div className={`${styles.previewDoc} ${styles.previewDocOn}`}>
                  <i />
                  annual-report.pdf
                </div>
                <div className={styles.previewDoc}>
                  <i />
                  product-manual.pdf
                </div>
              </div>
              <div className={styles.previewChat}>
                <div className={styles.previewUser}>What were the main risks this year?</div>
                <div className={styles.previewAnswer}>
                  <span className={styles.previewAvatar}>
                    <LogoMark />
                  </span>
                  <div>
                    <p>The report names three main risks: rising supply costs, a slower recovery in two markets, and a pending regulatory review.</p>
                    <div className={styles.previewChips}>
                      <span>Sources</span>
                      <b>1</b> p. 12 <b>2</b> p. 14 <b>3</b> p. 31
                    </div>
                  </div>
                </div>
                <div className={styles.previewInput}>
                  Ask anything about your documents
                  <span />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className={styles.section}>
          <span className={styles.eyebrow}>Features</span>
          <h2 className={styles.sectionTitle}>Answers you can trace back to the page</h2>
          <ul className={styles.features}>
            {FEATURES.map((feature) => (
              <li key={feature.title} className={styles.feature}>
                <span className={styles.featureIcon} aria-hidden="true">
                  {feature.icon}
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="how" className={styles.section}>
          <span className={styles.eyebrow}>How it works</span>
          <h2 className={styles.sectionTitle}>Three steps, no setup</h2>
          <ol className={styles.steps}>
            {STEPS.map((step, index) => (
              <li key={step.title} className={styles.step}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {index + 1}
                </span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="faq" className={styles.section}>
          <span className={styles.eyebrow}>FAQ</span>
          <h2 className={styles.sectionTitle}>Questions, answered</h2>
          <div className={styles.faq}>
            {FAQ.map((item) => (
              <details key={item.question} className={styles.faqItem}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.band}>
          <h2>Ready to ask your first question?</h2>
          <p>Upload a PDF and start chatting. No account needed.</p>
          {cta("Start chatting", styles.light)}
        </section>
      </main>

      <footer className={styles.footer}>
        <span className={styles.brand}>
          <span className={styles.logo}>
            <LogoMark />
          </span>
          RAG Document Assistant
        </span>
        <span>Answers grounded in your documents.</span>
      </footer>
    </div>
  );
}
