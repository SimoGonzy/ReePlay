import { readFileSync } from 'node:fs'

const version = JSON.parse(readFileSync('frontend/package.json', 'utf8')).version
const tauriVersion = JSON.parse(readFileSync('frontend/src-tauri/tauri.conf.json', 'utf8')).version
const cargo = readFileSync('frontend/src-tauri/Cargo.toml', 'utf8').match(/^version\s*=\s*"([^"]+)"/m)?.[1]
const tag = process.env.GITHUB_REF_NAME

if (!tag || tag !== `v${version}` || tauriVersion !== version || cargo !== version) {
  throw new Error(`Release tag and app versions must match: tag=${tag}, npm=${version}, Tauri=${tauriVersion}, Cargo=${cargo}`)
}
console.log(`Release versions match ${tag}`)

if (process.env.GITHUB_ACTIONS === 'true' &&
  (!process.env.TAURI_SIGNING_PRIVATE_KEY || !process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD)) {
  throw new Error('Both Tauri updater signing secrets must be set before building a release.')
}
