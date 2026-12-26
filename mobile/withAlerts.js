const {
  withAndroidManifest,
  withMainApplication,
} = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function withAlerts(config) {
  withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const services = (manifest.application[0].service ??= []);
    if (!services.some((s) => s.$['android:name'] === '.FinancialAlerts')) {
      services.push({
        $: {
          'android:name': '.FinancialAlerts',
          'android:exported': 'false',
          'android:permission':
            'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name':
                    'android.service.notification.NotificationListenerService',
                },
              },
            ],
          },
        ],
      });
    }
    const queries = (manifest.queries ??= [{}]);
    const intents = (queries[0].intent ??= []);
    if (
      !intents.some((i) =>
        i.category?.some(
          (c) => c.$['android:name'] === 'android.intent.category.LAUNCHER',
        ),
      )
    ) {
      intents.push({
        action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
        category: [
          { $: { 'android:name': 'android.intent.category.LAUNCHER' } },
        ],
      });
    }
    return mod;
  });
  return withMainApplication(config, (mod) => {
    const dir = path.dirname(mod.modResults.path);
    for (const file of ['PaymentParser.kt', 'FinancialAlerts.kt']) {
      fs.copyFileSync(
        path.join(__dirname, 'notifications', file),
        path.join(dir, file),
      );
    }
    const src = mod.modResults.contents;
    if (!src.includes('add(AlertsPackage())')) {
      if (!src.includes('packages.apply {'))
        throw Error('Missing React package list');
      mod.modResults.contents = src.replace(
        'packages.apply {',
        'packages.apply {\n          add(AlertsPackage())',
      );
    }
    return mod;
  });
};
