// Tells React's `act()` this environment is safe to flush updates synchronously inside it
// (see useOnlineStatus.test.tsx, the only test using act() so far).
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
