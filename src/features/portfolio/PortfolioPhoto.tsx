import styles from "./Portfolio.module.css";

export function PortfolioPhoto({ id, alt }: { id: string; alt: string }) {
  // The access-controlled image endpoint redirects to a short-lived private URL.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={styles.photo}
      src={`/api/portfolio/media/${id}`}
      alt={alt}
      loading="lazy"
      decoding="async"
    />
  );
}
