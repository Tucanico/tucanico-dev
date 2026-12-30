import Image from "next/image";
import icon from "./icon.svg";

// Decorative by default: next to the site's name, its own name would be read twice.
export default function Logo({ alt = "", className }: { alt?: string; className?: string }) {
  return <Image src={icon} alt={alt} className={className} priority />;
}
