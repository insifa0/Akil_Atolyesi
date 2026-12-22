import type { Difficulty } from '../../core/types'
import { chooseBotMove } from './rules'
import type { ChessMove, ChessState } from './rules'

export interface BotWorkerRequest {
  id: number
  state: ChessState
  difficulty: Difficulty
}

export interface BotWorkerResponse {
  id: number
  move: ChessMove | null
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<BotWorkerRequest>) => void) | null
  postMessage: (message: BotWorkerResponse) => void
}

const workerScope = globalThis as unknown as WorkerScope

workerScope.onmessage = (event) => {
  const { id, state, difficulty } = event.data
  const move = chooseBotMove(state, difficulty)
  workerScope.postMessage({ id, move })
}
