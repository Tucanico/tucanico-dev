import "./globals.css";

export const metadata = {
  title: "Tucanico",
  description: "Small apps, made with care.",
};

export const viewport = { themeColor: "#000000", colorScheme: "dark" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
