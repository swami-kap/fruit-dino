import {
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  addRotation,
  getSegmentIndex,
  isOutOfAttempts,
  isValidAttemptLimit,
  isValidDifficulty,
  isValidPower,
  powerToRotation,
} from './logic.js'

// phase: 'setup' | 'idle' | 'spinning' | 'eating' | 'won' | 'lost'
// maxAttempts: number of attempts allowed, or null for unlimited.
export function createInitialState(
  fruitIndex,
  difficulty = DEFAULT_DIFFICULTY,
  maxAttempts = DIFFICULTIES[difficulty].defaultMaxAttempts,
) {
  return {
    phase: 'idle',
    difficulty,
    maxAttempts,
    angle: 0,
    attempts: 0,
    fruitIndex,
    targetIndex: null,
    lastResult: null,
  }
}

// The screen shown before a game starts. It carries the settings used to prefill the form.
export function createSetupState(
  difficulty = DEFAULT_DIFFICULTY,
  maxAttempts = DIFFICULTIES[difficulty].defaultMaxAttempts,
) {
  return { ...createInitialState(null, difficulty, maxAttempts), phase: 'setup' }
}

export function gameReducer(state, action) {
  switch (action.type) {
    case 'START_GAME': {
      if (state.phase !== 'setup' || !isValidDifficulty(action.difficulty)) return state
      const { slices, defaultMaxAttempts } = DIFFICULTIES[action.difficulty]
      // Modes without a default limit are unlimited; the player cannot set one.
      // Limited modes need a valid whole-number limit (null is not allowed).
      const limited = defaultMaxAttempts !== null
      if (limited && !isValidAttemptLimit(action.maxAttempts)) return state
      const maxAttempts = limited ? action.maxAttempts : null
      if (!Number.isInteger(action.fruitIndex) || action.fruitIndex < 0 || action.fruitIndex >= slices) {
        return state
      }
      return createInitialState(action.fruitIndex, action.difficulty, maxAttempts)
    }
    case 'SHOW_SETUP': {
      // Not while the wheel is spinning or the dino is eating.
      if (state.phase === 'spinning' || state.phase === 'eating' || state.phase === 'setup') return state
      return createSetupState(state.difficulty, state.maxAttempts)
    }
    case 'SPIN': {
      if (state.phase !== 'idle' || !isValidPower(action.power)) return state
      const rotation = powerToRotation(action.power)
      const angle = addRotation(state.angle, rotation)
      // Hard: on every 2nd attempt the wheel slows as if stopping, then spins on 20% further.
      const extra = state.difficulty === 'hard' && (state.attempts + 1) % 2 === 0 ? addRotation(0, rotation * 0.2) : 0
      return {
        ...state,
        phase: 'spinning',
        angle,
        pendingExtra: extra || undefined,
        extraSpin: undefined,
        attempts: state.attempts + 1,
        targetIndex: getSegmentIndex(
          addRotation(state.difficulty === 'medium' && (state.attempts + 1) % 3 === 0 ? rotation : angle, extra),
          DIFFICULTIES[state.difficulty].slices,
        ),
        lastResult: null,
      }
    }
    case 'SPIN_END': {
      if (state.phase !== 'spinning') return state
      if (state.pendingExtra) {
        return { ...state, angle: addRotation(state.angle, state.pendingExtra), pendingExtra: undefined, extraSpin: true }
      }
      const hard = state.difficulty === 'hard'
      // Hard, odd attempts (1, 3, 5...): the dino eats the slice next to the one it stopped on.
      const slices = DIFFICULTIES[state.difficulty].slices
      const targetIndex = hard && state.attempts % 2 === 1 ? (state.targetIndex + 1) % slices : state.targetIndex
      // Hard: the fruit turns into meat while the dino eats it, and comes back afterwards.
      if (hard && targetIndex === state.fruitIndex) {
        return { ...state, phase: 'eating', targetIndex, fruitIndex: -1, hiddenFruit: state.fruitIndex }
      }
      return { ...state, phase: 'eating', targetIndex }
    }
    case 'EAT_END': {
      if (state.phase !== 'eating') return state
      // Eating the fruit on the very last attempt is still a win.
      if (state.targetIndex === state.fruitIndex) {
        return { ...state, phase: 'won', lastResult: 'fruit' }
      }
      const next =
        state.hiddenFruit === undefined ? state : { ...state, fruitIndex: state.hiddenFruit, hiddenFruit: undefined }
      if (isOutOfAttempts(state.maxAttempts, state.attempts)) {
        return { ...next, phase: 'lost', lastResult: 'meat' }
      }
      return { ...next, phase: 'idle', lastResult: 'meat' }
    }
    case 'RESET': {
      if (state.phase !== 'won' && state.phase !== 'lost') return state
      return {
        ...createInitialState(action.fruitIndex, state.difficulty, state.maxAttempts),
        attempts: state.phase === 'lost' ? state.attempts : 0,
      }
    }
    default:
      return state
  }
}
