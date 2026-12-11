// The default rspack config adds a forked type checker. On this machine it
// runs out of memory and fails the whole build. Type checking stays on via
// compilerOptions.typeCheck in nest-cli.json, which uses the CLI checker.
export default function rspackConfig(config) {
  const plugins = (config.plugins ?? []).filter(
    (plugin) => plugin?.constructor?.name !== 'ForkTsCheckerWebpackPlugin',
  );
  return { ...config, plugins };
}
