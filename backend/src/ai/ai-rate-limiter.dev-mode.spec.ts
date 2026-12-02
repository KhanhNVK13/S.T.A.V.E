import { AiRateLimiter } from './ai-rate-limiter';
import { resetDevModeState, setDevModeState } from '../dev-mode/dev-mode.state';

afterEach(() => resetDevModeState());

describe('BE-AIX-RL AiRateLimiter in dev mode', () => {
  it('UTCID01 the limit applies when dev mode is off', () => {
    const limiter = new AiRateLimiter();
    expect(limiter.tryConsume('u', { limit: 1 })).toBe(true);
    expect(limiter.tryConsume('u', { limit: 1 })).toBe(false);
  });

  it('UTCID02 dev mode lets that account through without limit', () => {
    setDevModeState('u', true);
    const limiter = new AiRateLimiter();
    for (let i = 0; i < 5; i += 1) {
      expect(limiter.tryConsume('u', { limit: 1 })).toBe(true);
    }
  });

  it('UTCID03 another account keeps its limit', () => {
    setDevModeState('u', true);
    const limiter = new AiRateLimiter();
    expect(limiter.tryConsume('other', { limit: 1 })).toBe(true);
    expect(limiter.tryConsume('other', { limit: 1 })).toBe(false);
  });
});
