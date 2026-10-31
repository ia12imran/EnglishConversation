// Settings live in the same local database module as other content helpers.
// This small module keeps imports short and avoids screens depending on the
// full content repository.
export { getSettings, saveSettings } from './contentRepo';
