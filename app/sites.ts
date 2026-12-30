import type { StaticImageData } from "next/image";
import ardaArchive from "./images/arda-archive.jpg";
import bufala from "./images/bufala.jpg";
import vidbase from "./images/vidbase.png";
import veryBadJokes from "./images/very-bad-jokes.jpg";

export type Site = {
  name: string;
  text: string;
  url: string;
  image: StaticImageData;
  monitorIdEnv?: string;
  isIcon?: boolean;
};

// The apps on the public page. `monitorIdEnv` puts one in the status line.
export const sites: Site[] = [
  {
    name: "Bufala",
    text: "Got a strange message? Find out if it is a scam.",
    url: "https://bufala.app/",
    image: bufala,
    monitorIdEnv: "BETTERSTACK_BUFALA_MONITOR_ID",
  },
  {
    name: "Arda Archive",
    text: "An unofficial fan map of Tolkien's world.",
    url: "https://arda-archive.tucanico.workers.dev/",
    image: ardaArchive,
    monitorIdEnv: "BETTERSTACK_ARDA_MONITOR_ID",
  },
  {
    name: "Very Bad Jokes",
    text: "Pick three words and get a terrible joke.",
    url: "https://very-bad-jokes.vercel.app/",
    image: veryBadJokes,
    monitorIdEnv: "BETTERSTACK_JOKES_MONITOR_ID",
  },
  {
    name: "VidBase",
    text: "A desktop catalogue for your video library.",
    url: "https://github.com/Tucanico/vid-base",
    image: vidbase,
    isIcon: true,
  },
];
