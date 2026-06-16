import { ANT, ARIO } from '@ar.io/sdk';
import { createSolanaRpc } from '@solana/kit';
import { SOLANA_RPC_URL, SOLANA_RPC_URLS } from '../config';

export const rpc = createSolanaRpc(SOLANA_RPC_URL);
export const rpcClients = SOLANA_RPC_URLS.map((url: string) => createSolanaRpc(url));

export const ario = ARIO.init({ rpc });
export const arioClients = rpcClients.map((rpcClient: typeof rpc) => ARIO.init({ rpc: rpcClient }));

export function getAnt(processId: string) {
  return ANT.init({ processId, rpc });
}

export function getAntClients(processId: string) {
  return rpcClients.map((rpcClient: typeof rpc) => ANT.init({ processId, rpc: rpcClient }));
}
