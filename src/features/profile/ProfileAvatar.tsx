"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "./Profile.module.css";

export function ProfileAvatar({ name, src }: { name: string; src?: string }) {
  const [failedSource, setFailedSource] = useState<string>();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();

  return (
    <span className={styles.rrAvatar} aria-hidden="true">
      {src && src !== failedSource ? (
        <Image src={src} alt="" fill unoptimized onError={() => setFailedSource(src)} />
      ) : (
        initials
      )}
    </span>
  );
}
