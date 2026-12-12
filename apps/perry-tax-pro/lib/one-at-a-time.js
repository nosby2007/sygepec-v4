// Runs an async task one at a time. `slot` is { current: null }, like a React ref: a call made
// while a run is in progress joins it, and a call made after it ended starts a new one. The
// slot is cleared from outside the task: a task that ends without waiting for anything would
// otherwise clear it before its run is even stored, and every later call would get that old,
// finished run.
export function oneAtATime(slot, task) {
  if (!slot.current) {
    const run = Promise.resolve().then(task);
    const clear = () => { slot.current = null; };
    slot.current = run;
    run.then(clear, clear);
  }
  return slot.current;
}