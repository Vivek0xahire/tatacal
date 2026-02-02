const { withAppBuildGradle } = require('@expo/config-plugins');

const withAndroidGradleFix = (config) => {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.contents.includes('configurations.all')) {
      return config;
    }

    // Add dependency exclusions to fix duplicate class errors
    const gradleConfig = `
android {
    configurations.all {
        exclude group: 'com.android.support', module: 'support-compat'
        exclude group: 'com.android.support', module: 'support-v4'
        exclude group: 'com.android.support', module: 'versionedparcelable'
    }
}
`;

    config.modResults.contents = config.modResults.contents.replace(
      /android\s*{/,
      gradleConfig
    );

    return config;
  });
};

module.exports = withAndroidGradleFix;
