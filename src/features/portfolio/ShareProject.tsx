"use client";
import { Share2 } from "lucide-react";
import { useState } from "react";
import styles from "./Portfolio.module.css";

export function ShareProject({ title }: { title: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title, url: window.location.href });
      else {
        await navigator.clipboard.writeText(window.location.href);
        setMessage("Project link copied.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setMessage("Copy the page address to share this project.");
    }
  }
  return (
    <>
      <button
        className={styles.closeDialog}
        type="button"
        aria-label="Share project"
        onClick={share}
      >
        <Share2 size={19} aria-hidden="true" />
      </button>
      {message && <span role="status">{message}</span>}
    </>
  );
}
