import { AppService } from './app.service.js';

describe('AppService', () => {
  it('is defined', () => {
    expect(new AppService()).toBeDefined();
  });

  it('returns "Hello World!" from getHello', () => {
    expect(new AppService().getHello()).toBe('Hello World!');
  });
});
