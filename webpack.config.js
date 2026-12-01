const path = require('path');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const TerserPlugin = require('terser-webpack-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');

function createModuleRules(isProduction) {
  return [
    {
      test: /\.tsx?$/,
      use: {
        loader: 'ts-loader',
        options: { transpileOnly: true }
      },
      exclude: /node_modules/
    },
    {
      test: /\.(js|jsx)$/,
      exclude: /node_modules/,
      use: {
        loader: 'babel-loader',
        options: {
          presets: ['@babel/preset-env', '@babel/preset-react']
        }
      }
    },
    {
      test: /\.css$/,
      use: [
        isProduction ? MiniCssExtractPlugin.loader : 'style-loader',
        'css-loader'
      ]
    },
    {
      test: /\.(png|jpg|jpeg|gif|svg)$/,
      type: 'asset/resource',
      generator: { filename: 'icons/[name][ext]' }
    }
  ];
}

function createPlugins(isProduction) {
  return [
    new CopyWebpackPlugin({
      patterns: [
        { from: 'public/manifest.json', to: 'manifest.json' },
        { from: 'public/popup.html', to: 'popup.html' },
        { from: 'public/options.html', to: 'options.html' },
        { from: 'public/swagger-viewer.html', to: 'swagger-viewer.html' },
        { from: 'public/redoc-viewer.html', to: 'redoc-viewer.html' },
        { from: 'src/assets/styles/popup.css', to: 'popup.css' },
        { from: 'src/assets/styles/options.css', to: 'options.css' },
        { from: 'src/assets/styles/content.css', to: 'content.css' },
        { from: 'src/assets/styles/json-viewer.css', to: 'assets/styles/json-viewer.css' },
        { from: 'src/assets/styles/image-downloader.css', to: 'assets/styles/image-downloader.css' },
        { from: 'src/assets/styles/swagger-viewer.css', to: 'assets/styles/swagger-viewer.css' },
        {
          from: 'node_modules/swagger-ui-dist/swagger-ui-bundle.js',
          to: 'assets/swagger/swagger-ui-bundle.js',
          info: { minimized: true }
        },
        {
          from: 'node_modules/swagger-ui-dist/swagger-ui-standalone-preset.js',
          to: 'assets/swagger/swagger-ui-standalone-preset.js',
          info: { minimized: true }
        },
        {
          from: 'node_modules/swagger-ui-dist/swagger-ui.css',
          to: 'assets/swagger/swagger-ui.css',
          info: { minimized: true }
        },
        {
          from: 'node_modules/redoc/bundles/redoc.standalone.js',
          to: 'assets/redoc/redoc.standalone.js',
          info: { minimized: true }
        },
        {
          from: 'node_modules/rapidoc/dist/rapidoc-min.js',
          to: 'assets/rapidoc/rapidoc-min.js',
          info: { minimized: true }
        },
        { from: 'public/icons', to: 'icons', noErrorOnMissing: true }
      ]
    }),
    ...(isProduction ? [new MiniCssExtractPlugin({ filename: '[name].css' })] : [])
  ];
}

module.exports = (_env, argv) => {
  const isProduction = argv.mode === 'production';

  return {
    entry: {
      popup: './src/popup.tsx',
      options: './src/options.ts',
      background: './src/background.ts',
      content: './src/content.ts',
      'swagger-viewer': './src/swaggerViewerPage.ts',
      'redoc-viewer': './src/redocViewerPage.ts'
    },
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: '[name].js',
      clean: true
    },
    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
      alias: { '@': path.resolve(__dirname, 'src') }
    },
    module: {
      rules: createModuleRules(isProduction)
    },
    plugins: createPlugins(isProduction),
    optimization: {
      minimize: isProduction,
      minimizer: [
        new TerserPlugin({
          terserOptions: {
            compress: {
              drop_console: isProduction,
              drop_debugger: isProduction
            },
            format: { comments: false }
          },
          extractComments: false
        }),
        new CssMinimizerPlugin()
      ]
    },
    devtool: isProduction ? false : 'source-map',
    stats: {
      colors: true,
      modules: false,
      chunks: false,
      chunkModules: false
    }
  };
};
