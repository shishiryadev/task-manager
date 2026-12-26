import '../components/base.css';
export const metadata = { title: 'Planline: from client notes to a ship date', description: 'Turn client points into reviewed stories and see how scope and capacity move the release date.' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
