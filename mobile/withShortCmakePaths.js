// Keep generated C++ object paths within the Windows Ninja path limit.
const { withAppBuildGradle } = require('expo/config-plugins');
module.exports = function withShortCmakePaths(config) {
  return withAppBuildGradle(config, (mod) => {
    if (process.platform !== 'win32') return mod;
    const gradle = mod.modResults;
    if (!gradle.contents.includes('CMAKE_OBJECT_PATH_MAX=255')) {
      gradle.contents = gradle.contents.replace(
        '    defaultConfig {',
        `    externalNativeBuild {
        cmake { buildStagingDirectory new File(gradle.gradleUserHomeDir, 'fincore-cxx/' + rootProject.projectDir.path.hashCode()) }
    }
    defaultConfig {
        externalNativeBuild { cmake { arguments '-DCMAKE_OBJECT_PATH_MAX=255' } }`,
      );
    }
    return mod;
  });
};
