import Logo from "./logo";
import styles from "./home.module.css";

export default function Home() {
  return (
    <main className={styles.home}>
      <Logo alt="Tucanico" className={styles.logo} />
      <p>
        Nothing here yet,
        <br />
        but maybe in a while...
      </p>
    </main>
  );
}
