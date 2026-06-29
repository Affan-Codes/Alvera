import { StateTransitionError } from './errors.js';

export function assertTransition<TState extends string>(
  currentState: TState,
  targetState: TState,
  allowedTransitions: Readonly<Record<TState, readonly TState[]>>,
  entityName: string
): void {
  const allowed = allowedTransitions[currentState];
  if (!allowed.includes(targetState)) {
    throw new StateTransitionError(
      `Illegal ${entityName} state transition: ${currentState} -> ${targetState}`,
      {
        entityName,
        currentState,
        targetState,
        allowed,
      }
    );
  }
}
