import { AiRateLimiter } from './ai-rate-limiter';
import { setDevModeState } from '../dev-mode/dev-mode.state';

afterEach(() => setDevModeState(false));

describe('BE-AIX-RL AiRateLimiter in dev mode', () => {
  it('UTCID01 the limit applies when dev mode is off', () => {
    const limiter = new AiRateLimiter();
    expect(limiter.tryConsume('u', { limit: 1 })).toBe(true);
    expect(limiter.tryConsume('u', { limit: 1 })).toBe(false);
  });

  it('UTCID02 dev mode lets every call through', () => {
    setDevModeState(true);
    const limiter = new AiRateLimiter();
    for (let i = 0; i < 5; i += 1) {
      expect(limiter.tryConsume('u', { limit: 1 })).toBe(true);
    }
  });
});
