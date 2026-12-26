const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const libRs = fs.readFileSync(path.join(root, 'src-tauri', 'src', 'lib.rs'), 'utf8');
const mobileRs = fs.readFileSync(path.join(root, 'src-tauri', 'src', 'mobile.rs'), 'utf8');

const setupStart = libRs.indexOf('.setup(move |app|');
assert.notEqual(setupStart, -1, 'Tauri setup callback is missing');
const setup = libRs.slice(setupStart, setupStart + 6_000);
assert.match(setup, /app\.manage\(context\.clone\(\)\)/);
assert.match(setup, /start_android_initialization\(app\.handle\(\)\.clone\(\), context\.clone\(\)\)/);
assert.doesNotMatch(setup, /mobile::(?:import_legacy_state|consume_events|configure)\(app\.handle/,
  'Android bridge initialization must not block Tauri setup');

const getStateStart = libRs.indexOf('async fn get_state');
assert.notEqual(getStateStart, -1, 'get_state command is missing');
const getState = libRs.slice(getStateStart, getStateStart + 700);
assert.doesNotMatch(getState, /mobile::consume_events/,
  'get_state must return the Rust snapshot without a synchronous bridge round trip');

const initStart = libRs.indexOf('fn start_android_initialization');
assert.notEqual(initStart, -1, 'Android background initializer is missing');
const initializer = libRs.slice(initStart, initStart + 4_500);
assert.match(initializer, /spawn_blocking/);
assert.match(initializer, /mobile::import_legacy_state/);
assert.match(initializer, /mobile::consume_events/);
assert.match(initializer, /mobile::configure/);
assert.match(initializer, /start_webdav_background/);

assert.match(mobileRs, /call_lock:\s*Arc<Mutex<\(\)>>/);
assert.match(mobileRs, /call_lock[\s\S]{0,300}\.lock\(\)/,
  'Android bridge calls must be serialized during startup and foreground actions');
assert.match(mobileRs, /fn run_network\(&self/,
  'Long-running Android network bridge calls must use a dedicated non-call_lock path');
assert.match(mobileRs, /run_network\(\s*"syncNow"/,
  'syncNow must not hold call_lock across network I/O');
assert.match(mobileRs, /run_network\(\s*"webDavDownload"/,
  'webDavDownload must not hold call_lock across network I/O');
assert.match(mobileRs, /run_network\(\s*"webDavUpload"/,
  'webDavUpload must not hold call_lock across network I/O');
assert.match(mobileRs, /run_network\(\s*"testWebDavConnection"/,
  'testWebDavConnection must not hold call_lock across network I/O');

for (const command of [
  'toggle_follow',
  'unfollow',
  'update_follow_title',
  'toggle_task',
  'resolve_task_review',
  'update_settings',
  'get_cache_info',
  'clear_cache',
  'bangumi_update_sync_settings',
  'bangumi_set_rating',
  'bangumi_set_watched_episode',
  'bangumi_auth_status',
  'bangumi_save_token',
  'bangumi_disconnect',
  'bangumi_set_api_base_url',
  'bangumi_confirm_mapping',
  'bangumi_skip_mapping',
  'get_webdav_config',
  'save_webdav_config',
  'request_exact_scheduling',
]) {
  assert.match(
    libRs,
    new RegExp(`async fn ${command}\\b`),
    `${command} must be async so Android IPC/Main thread never blocks during foreground navigation or sync`,
  );
}

const pluginKt = fs.readFileSync(
  path.join(root, 'src-tauri', 'gen', 'android', 'app', 'src', 'main', 'java', 'io', 'anilog', 'android', 'AniLogPlugin.kt'),
  'utf8',
);
assert.match(pluginKt, /configExecutor\.execute/,
  'AniLogPlugin.configure must run off the Android Main UI thread');
assert.match(pluginKt, /quickExecutor\.execute/,
  'AniLogPlugin local/keystore commands must run off the Android Main UI thread');

console.log('Android startup bridge contract passed.');
