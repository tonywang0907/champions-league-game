export default function PlayLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className="play-screen">{children}</div>;
}
