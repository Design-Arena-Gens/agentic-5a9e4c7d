"use client";
import React, { useState } from "react";
import Game from "./components/Game";
import "./globals.css";

export default function Page() {
  const [showHelp, setShowHelp] = useState(true);
  return (
    <main className="container">
      <header className="header">
        <h1>Mini Angry Birds</h1>
        <div className="actions">
          <button onClick={() => setShowHelp((s) => !s)}>{showHelp ? "Hide" : "Show"} Help</button>
          <a className="github" href="https://vercel.com" target="_blank" rel="noreferrer">Deployed on Vercel</a>
        </div>
      </header>
      {showHelp && (
        <section className="help">
          <ul>
            <li>Drag from the slingshot to aim, release to fire.</li>
            <li>Knock out all the pigs to win the level.</li>
            <li>Press R to reset, N for a new level.</li>
          </ul>
        </section>
      )}
      <section className="game">
        <Game />
      </section>
      <footer className="footer">Made with Next.js + React Canvas</footer>
    </main>
  );
}
