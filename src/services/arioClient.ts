import { ANT, ARIO } from '@ar.io/sdk';
import { createSolanaRpc } from '@solana/kit';
import { SOLANA_RPC_URL } from '../config';

export const rpc = createSolanaRpc(SOLANA_RPC_URL);

export const ario = ARIO.init({ rpc });

export function getAnt(processId: string) {
  return ANT.init({ processId, rpc });
}
