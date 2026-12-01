import adapter from '@sveltejs/adapter-vercel';

const config = {
  kit: {
    adapter: adapter({ runtime: 'nodejs22.x' }),
    alias: { '$engines': 'src/lib/engines', '$components': 'src/lib/components' }
  }
};

export default config;
