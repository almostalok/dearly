import "./style.css";
export const metadata = {
  title: "Dearly — Little websites for big feelings",
  description: "Turn your favorite memories into an interactive gift.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
