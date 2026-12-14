import type { Metadata } from "next";
import Image from "next/image";
import styles from "./ComingSoon.module.css";

const description =
  "Realrank is building a city-first discovery index for real estate companies and marketers in India.";

export const metadata: Metadata = {
  title: "Coming soon",
  description,
  alternates: { canonical: "/coming-soon" },
  robots: { index: false, follow: false },
  openGraph: { title: "Realrank — Coming soon", description, type: "website" },
};

export default function ComingSoonPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Image
          src="/brand/realrank-logo-horizontal.svg"
          width={188}
          height={47}
          alt="Realrank"
          priority
        />
      </header>

      <main className={styles.main}>
        <div className={styles.hero}>
          <div className={styles.status}>
            <span aria-hidden="true" />
            Currently in development
          </div>
          <h1>
            Coming <em>soon.</em>
          </h1>
          <p className={styles.tagline}>A new way to discover real estate.</p>
          <p className={styles.description}>
            We’re building a city-first discovery index for real estate companies and marketers in
            India. Explore portfolios, discover local businesses and connect directly.
          </p>
          <p className={styles.signoff}>Built for a more transparent discovery experience.</p>
        </div>
      </main>

      <footer className={styles.footer}>
        <span>© 2026 Realrank</span>
        <span>realrank.in</span>
      </footer>
    </div>
  );
}
