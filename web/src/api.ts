// '#api-impl' is a build-time alias (see vite.config.ts): the normal build
// resolves it to httpClient.ts (talks to the server), the standalone build
// resolves it to localBackend.ts (mock engine running in the browser).
export { apiClient } from '#api-impl';
