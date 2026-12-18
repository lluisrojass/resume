"use client";

import { useLayoutEffect, useState } from "react";
import { EffectScene } from "../components/effect-scene";
import { employers, email } from "../components/resume";

export default function Resume() {
  const [preference, setPreference] = useState(null);
  const [systemTheme, setSystemTheme] = useState("system");
  const theme = preference ?? systemTheme;
  const lightMode = theme === "light";

  useLayoutEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const sync = () => setSystemTheme(media.matches ? "light" : "dark");
    sync();
    media.addEventListener("change", sync);

    let choice = new URLSearchParams(window.location.search).get("theme");
    if (choice !== "light" && choice !== "dark") {
      try {
        choice = localStorage.getItem("resume-theme");
      } catch { /* Storage is optional in private browsing. */ }
    }
    if (choice === "light" || choice === "dark") setPreference(choice);
    return () => media.removeEventListener("change", sync);
  }, []);

  const action = lightMode ? "Switch to dark mode" : "Switch to light mode";
  function switchTheme() {
    const next = lightMode ? "dark" : "light";
    setPreference(next);
    try {
      localStorage.setItem("resume-theme", next);
    } catch { /* Keep the current page usable without storage. */ }
    const url = new URL(window.location.href);
    if (url.searchParams.has("theme")) {
      url.searchParams.set("theme", next);
      window.history.replaceState(null, "", url);
    }
  }

  return (
    <div className="resume" data-theme={theme}>
      <EffectScene lightMode={lightMode} />
      <main className="transcript">
        <header>
          <span id="portrait-slot" role="img" aria-label="Pixel portrait of Luis Rojas" />
          <h1>Luis Rojas</h1>
          <p>I’m a software engineer at IBM. I build React tools for other developers and helped bring AskIBM, an AI assistant, to 250,000 employees.</p>
          <div className="actions">
            <nav aria-label="Contact">
              <a href={"mailto:" + email} title={email}>Email</a>
              <a href="https://github.com/lluisrojass" title="GitHub">GitHub</a>
              <a href="https://www.linkedin.com/in/lluisrojass/" title="LinkedIn">LinkedIn</a>
            </nav>
            <button type="button" aria-label={action} title={action} onClick={switchTheme}>
              {lightMode ? "☾" : "☀"}
            </button>
          </div>
        </header>
        {employers.map(block => (
          <article key={block.name}>
            {block.name === "IBM" && <span id="ibm-slot" aria-hidden="true" />}
            {block.name === "Publicis Sapient" && <span id="publicis-slot" aria-hidden="true" />}
            <div className="pair">
              <h2>{block.name}</h2>
              <p>{block.location}</p>
            </div>
            {block.roles.map(role => (
              <section key={role.title}>
                <div className="pair">
                  <h3>{role.title}</h3>
                  <p>{role.dates}</p>
                </div>
                <ul>{role.points.map(point => <li key={point}>{point}</li>)}</ul>
              </section>
            ))}
          </article>
        ))}
      </main>
    </div>
  );
}
