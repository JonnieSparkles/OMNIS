const DEFAULT_SOLANA_RPC_URLS = [
  'https://api.mainnet.solana.com',
  'https://solana-rpc.publicnode.com',
  'https://rpc.ankr.com/solana',
];

export const CUSTOM_SOLANA_RPC_STORAGE_KEY = 'omnis-custom-solana-rpc-url';

const configuredRpcUrls =
  import.meta.env.VITE_SOLANA_RPC_URLS || import.meta.env.VITE_SOLANA_RPC_URL;

const envRpcUrls = configuredRpcUrls
  ? configuredRpcUrls
      .split(',')
      .map((url: string) => url.trim())
      .filter(Boolean)
  : DEFAULT_SOLANA_RPC_URLS;

const customRpcUrl = typeof window !== 'undefined'
  ? localStorage.getItem(CUSTOM_SOLANA_RPC_STORAGE_KEY)?.trim()
  : '';

export const SOLANA_RPC_URLS: string[] = [
  ...(customRpcUrl ? [customRpcUrl] : []),
  ...envRpcUrls.filter(url => url !== customRpcUrl),
];

export const SOLANA_RPC_URL = SOLANA_RPC_URLS[0];
