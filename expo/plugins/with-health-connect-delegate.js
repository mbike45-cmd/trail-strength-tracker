const { withMainActivity } = require("expo/config-plugins");

const IMPORT = "import dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate";
const CALL = "HealthConnectPermissionDelegate.setPermissionDelegate(this)";

/**
 * react-native-health-connect 5.x returns the permission dialog's result through a delegate that MainActivity
 * registers in onCreate; its own config plugin only edits the manifest.
 */
module.exports = function withHealthConnectDelegate(config) {
  return withMainActivity(config, (config) => {
    let src = config.modResults.contents;
    if (config.modResults.language !== "kt" || src.includes(CALL)) return config;
    src = src.replace(/^(package .*)$/m, `$1\n\n${IMPORT}`);
    src = src.replace(/^(\s*)(super\.onCreate\([^)]*\))/m, `$1$2\n$1${CALL}`);
    if (!src.includes(CALL)) throw new Error("with-health-connect-delegate: MainActivity has no super.onCreate call");
    config.modResults.contents = src;
    return config;
  });
};
