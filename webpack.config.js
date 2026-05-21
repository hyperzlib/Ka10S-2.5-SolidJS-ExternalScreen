const path = require('path');

module.exports = {
  entry: {
    bundle: './src/index.jsx'
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
    chunkFilename: '[id].bundle.js'
  },
  resolve: {
    extensions: ['.js', '.jsx'],
    alias: {
      'solid-js$': path.resolve(__dirname, 'node_modules/solid-js/dist/solid.cjs'),
      'solid-js/web$': path.resolve(__dirname, 'node_modules/solid-js/web/dist/web.cjs')
    }
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx|cjs)$/,
        include: [
          path.resolve(__dirname, 'src'),
          path.resolve(__dirname, 'node_modules/solid-js'),
          path.resolve(__dirname, 'node_modules/solid-js/web')
        ],
        use: {
          loader: 'babel-loader',
          options: {
            presets: [
              [
                '@babel/preset-env',
                {
                  targets: {
                    firefox: '48'
                  },
                  useBuiltIns: 'entry',
                  corejs: 3
                }
              ],
              'babel-preset-solid'
            ]
          }
        }
      }
    ]
  }
};
