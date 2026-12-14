/** @type {import('next').NextConfig} */
// Vercel must receive its own environment variables before building the client.
if (process.env.VERCEL === '1') {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) in Vercel before deploying.');
  }
  let role = key.startsWith('sb_publishable_') ? 'anon' : '';
  try {
    role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role;
  } catch {
    // Publishable keys are not JWTs.
  }
  if (role !== 'anon') {
    throw new Error('Only a Supabase publishable/anon key may be exposed to the browser.');
  }
}

const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ["img.freepik.com"],
  },
};

export default nextConfig;
