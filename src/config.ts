const DEFAULT_SOLANA_RPC_URLS = [
  'https://api.mainnet.solana.com',
  'https://solana-rpc.publicnode.com',
  'https://rpc.ankr.com/solana',
];

const configuredRpcUrls =
  import.meta.env.VITE_SOLANA_RPC_URLS || import.meta.env.VITE_SOLANA_RPC_URL;

export const SOLANA_RPC_URLS: string[] = configuredRpcUrls
  ? configuredRpcUrls
      .split(',')
      .map((url: string) => url.trim())
      .filter(Boolean)
  : DEFAULT_SOLANA_RPC_URLS;

export const SOLANA_RPC_URL = SOLANA_RPC_URLS[0];
