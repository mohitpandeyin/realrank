"use client";

import { ImageIcon } from "lucide-react";
import { useState } from "react";
import { PortfolioPhoto } from "./PortfolioPhoto";
import styles from "./Portfolio.module.css";

export function ProjectGallery({ ids, title }: { ids: string[]; title: string }) {
  const [active, setActive] = useState(0);
  return (
    <div className={styles.projectGallery} aria-label="Project photos">
      <div className={styles.projectCover}>
        {ids[active] ? (
          <PortfolioPhoto
            key={ids[active]}
            id={ids[active]}
            alt={`${title}, photo ${active + 1}`}
          />
        ) : (
          <div>
            <ImageIcon aria-hidden="true" size={30} />
            <span>No photos shared yet</span>
          </div>
        )}
      </div>
      {ids.length > 1 && (
        <div className={styles.projectThumbnails}>
          {ids.map((id, index) => (
            <button
              key={id}
              type="button"
              aria-label={`View photo ${index + 1}`}
              aria-pressed={active === index}
              onClick={() => setActive(index)}
            >
              <PortfolioPhoto id={id} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
