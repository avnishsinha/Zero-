module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { chrome: '120' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
    '@babel/preset-typescript',
  ],
  env: { test: { presets: [['@babel/preset-env', { targets: { node: 'current' } }]] } },
};
