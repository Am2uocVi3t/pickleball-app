import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin', 'vietnamese'] });

export const metadata: Metadata = {
  title: 'Pickleball Club - Match & Fund Management',
  description: 'Hệ thống ghi nhận trận đấu, tính tiền thua, quỹ nhóm và bảng phong thần Pickleball',
  icons: {
    icon: 'https://img.freepik.com/premium-vector/pickleball-paddles-logo-pickleball-club-icon-vector_854827-129.jpg?w=2000',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{document.documentElement.dataset.theme=localStorage.getItem('pb-theme')==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}` }} />
      </head>
      <body className={`${inter.className} antialiased min-h-screen`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
