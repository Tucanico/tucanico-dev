import Image from "next/image";
import Header from "./header";
import { sites } from "./sites";
import StatusLine from "./status-line";
import styles from "./home.module.css";

export default function Home() {
  return (
    <>
      <Header name="Tucanico" />
      <main className={styles.page}>
        <h1 className={styles.title}>Small apps, made with care.</h1>
        <StatusLine />
        <ul className={styles.cards}>
          {sites.map(({ name, text, url, image, isIcon }, index) => (
            <li key={name}>
              <a href={url} className={styles.card}>
                <Image
                  src={image}
                  alt=""
                  sizes="(max-width: 860px) 100vw, 600px"
                  priority={index < 2}
                  className={isIcon ? `${styles.image} ${styles.icon}` : styles.image}
                />
                <h2>{name}</h2>
                <p>{text}</p>
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.footer}>
          Made by <a href="https://jacopolombardo.com/">Jacopo Lombardo</a>
        </p>
      </main>
    </>
  );
}
