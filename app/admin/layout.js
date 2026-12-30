import ui from "./ui.module.css";

export default function AdminLayout({ children }) {
  return <div className={ui.root}>{children}</div>;
}
