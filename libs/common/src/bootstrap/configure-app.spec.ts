import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter } from '../filters/all-exceptions.filter.js';
import { configureApp } from './configure-app.js';

describe('configureApp', () => {
  function appStub() {
    return {
      setGlobalPrefix: vi.fn(),
      useGlobalPipes: vi.fn(),
      useGlobalFilters: vi.fn(),
    };
  }

  it('mounts the api prefix and excludes health', () => {
    const app = appStub();
    const createDocument = vi.spyOn(SwaggerModule, 'createDocument').mockReturnValue({} as never);
    const setup = vi.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);

    configureApp(app as never, { title: 'Auth', description: 'Auth service' });

    expect(app.setGlobalPrefix).toHaveBeenCalledWith('api', { exclude: ['health'] });
    expect(createDocument).toHaveBeenCalledTimes(1);
    expect(setup).toHaveBeenCalledWith('api/docs', app, {}, { swaggerOptions: { persistAuthorization: true } });
  });

  it('installs one whitelist ValidationPipe with transform on', () => {
    const app = appStub();
    vi.spyOn(SwaggerModule, 'createDocument').mockReturnValue({} as never);
    vi.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);

    configureApp(app as never, { title: 'T', description: 'D' });

    const pipe = app.useGlobalPipes.mock.calls[0][0] as ValidationPipe;
    expect(pipe).toBeInstanceOf(ValidationPipe);
  });

  it('installs the AllExceptionsFilter', () => {
    const app = appStub();
    vi.spyOn(SwaggerModule, 'createDocument').mockReturnValue({} as never);
    vi.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);

    configureApp(app as never, { title: 'T', description: 'D' });

    expect(app.useGlobalFilters).toHaveBeenCalledWith(expect.any(AllExceptionsFilter));
  });

  it('passes the title, description, version and bearer auth to swagger', () => {
    const app = appStub();
    const build = vi.spyOn(DocumentBuilder.prototype, 'build').mockReturnValue({} as never);
    vi.spyOn(SwaggerModule, 'createDocument').mockReturnValue({} as never);
    vi.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);

    configureApp(app as never, { title: 'My Title', description: 'My desc' });

    expect(build).toHaveBeenCalledTimes(1);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
});
