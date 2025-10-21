export const metadata = {
  title: "Mini Angry Birds",
  description: "A tiny physics slingshot game built with Next.js"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
