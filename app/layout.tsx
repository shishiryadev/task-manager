import '../components/shared.css';
export const metadata = { title: 'Planline: from client notes to a plan', description: 'Turn requirements into reviewed user stories with acceptance criteria and a finish date.' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
